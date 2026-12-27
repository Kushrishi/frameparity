// reference WIDTH HEIGHT VERSION: writes the desktop build's tensor for a fixed
// synthetic image to stdout. build.sh records the hashes; the tests check that
// the browser build gives the same bytes.
#include <cstdint>
#include <cstdio>
#include <cstdlib>

extern "C" std::uint8_t* load(std::uint32_t, std::uint32_t);
extern "C" const float* prepare(int, int);

int main(int argc, char** argv) {
    if (argc != 4)
        return 2;
    const auto width = std::uint32_t(std::atoi(argv[1])),
               height = std::uint32_t(std::atoi(argv[2]));
    std::uint8_t* pixels = load(width, height);
    if (!pixels)
        return 1;
    std::uint32_t state = 1;
    for (std::size_t i = 0; i < std::size_t(width) * height * 3; ++i) {
        state = state * 1664525 + 1013904223;
        pixels[i] = std::uint8_t(state >> 24);
    }
    const std::size_t count = 224 * 224 * 3;
    return std::fwrite(prepare(std::atoi(argv[3]), 1), 4, count, stdout) == count ? 0 : 1;
}
