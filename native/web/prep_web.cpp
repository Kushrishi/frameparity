// The browser demo's entry points. The same file is compiled to WebAssembly for
// the page and natively for the reference hashes (see build.sh).
#include "versions.hpp"
#include <algorithm>
#include <cmath>
#include <cstring>

namespace {
constexpr std::size_t values = 224 * 224 * 3;
asl::replay::RgbImage* image = nullptr; // made on first load, reused after
float result[values];
} // namespace

#ifdef __wasm__
extern "C" void arena_reset();
extern "C" void arena_keep();
#else
static void arena_reset() {}
static void arena_keep() {}
#endif

extern "C" {
// Returns where to write width * height * 3 RGB bytes, or null for a size the
// replay tool also refuses.
std::uint8_t* load(std::uint32_t width, std::uint32_t height) {
    if (!width || !height || std::uint64_t(width) * height > 1000000)
        return nullptr;
    const double ratio = 256.0 / std::min(width, height);
    const double w = std::nearbyint(ratio * width), h = std::nearbyint(ratio * height);
    if (w * h > 1000000 || w * height > 1000000)
        return nullptr;
    if (!image) { // one buffer, large enough for every accepted size
        image = new asl::replay::RgbImage{};
        image->pixels.reserve(3000000);
        arena_keep();
    }
    image->width = width;
    image->height = height;
    image->pixels.resize(std::size_t(width) * height * 3);
    return image->pixels.data();
}

// Prepares the loaded image `repeats` times. 0 = original, 1 = new, 2 = shortcut.
const float* prepare(int version, int repeats) {
    for (int i = 0; i < repeats; ++i) {
        arena_reset();
        const auto out = version == 0   ? asl::replay::preprocess_original(*image)
                         : version == 1 ? asl::replay::preprocess_imagenet_center(*image)
                                        : asl::replay::preprocess_shortcut(*image);
        std::memcpy(result, out.data(), sizeof result);
    }
    return result;
}
}
