#pragma once

#include "asl/preprocess.hpp"
#include <vector>

namespace asl::replay {
// native/src/preprocess_center.cpp as it was at b010ca0, before the speed work.
// original_center.cpp is that file byte for byte; build.sh renames its function.
std::vector<float> preprocess_original(const RgbImage& image);
// Made for the browser demo only, to show a difference being caught: the same
// size and crop, but each output pixel blends four source pixels and skips the
// smoothing. Not part of the replay tool and never timed in its results.
std::vector<float> preprocess_shortcut(const RgbImage& image);
} // namespace asl::replay
