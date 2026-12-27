#include "versions.hpp"
#include <algorithm>
#include <cmath>

namespace asl::replay {
std::vector<float> preprocess_shortcut(const RgbImage& image) {
    constexpr std::uint32_t crop = 224;
    constexpr double mean[] = {0.485, 0.456, 0.406};
    constexpr double stddev[] = {0.229, 0.224, 0.225};
    float table[3][256];
    for (int c = 0; c < 3; ++c)
        for (int v = 0; v < 256; ++v)
            table[c][v] = static_cast<float>((double(v) / 255.0 - mean[c]) / stddev[c]);

    const double ratio = 256.0 / std::min(image.width, image.height);
    const auto width = std::uint32_t(std::nearbyint(ratio * image.width));
    const auto height = std::uint32_t(std::nearbyint(ratio * image.height));
    const auto left = width / 2 - crop / 2, top = height / 2 - crop / 2;

    struct Sample {
        std::uint32_t first, second;
        float weight;
    };
    const auto sample = [](std::uint32_t out, std::uint32_t in_size, std::uint32_t out_size) {
        const double at =
            std::clamp((out + 0.5) * in_size / out_size - 0.5, 0.0, double(in_size - 1));
        const auto first = std::uint32_t(at);
        return Sample{first, std::min(first + 1, in_size - 1), float(at - first)};
    };
    Sample columns[crop];
    for (std::uint32_t x = 0; x < crop; ++x)
        columns[x] = sample(x + left, image.width, width);

    std::vector<float> out(std::size_t(crop) * crop * 3);
    for (std::uint32_t y = 0; y < crop; ++y) {
        const auto row = sample(y + top, image.height, height);
        const auto* upper = image.pixels.data() + std::size_t(row.first) * image.width * 3;
        const auto* lower = image.pixels.data() + std::size_t(row.second) * image.width * 3;
        for (std::uint32_t x = 0; x < crop; ++x) {
            const auto& s = columns[x];
            for (std::uint32_t c = 0; c < 3; ++c) {
                const float a = upper[s.first * 3 + c], b = upper[s.second * 3 + c];
                const float d = lower[s.first * 3 + c], e = lower[s.second * 3 + c];
                const float high = a + (b - a) * s.weight, low = d + (e - d) * s.weight;
                const int value = int(high + (low - high) * row.weight + 0.5F);
                out[(std::size_t(c) * crop + y) * crop + x] = table[c][value];
            }
        }
    }
    return out;
}
} // namespace asl::replay
