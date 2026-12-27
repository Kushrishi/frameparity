#!/usr/bin/env bash
# Builds web/prep.wasm from the replay tool's own source, and records
# what it was built from. Needs clang, lld and g++ 13 on Linux x64; nothing else.
#   native/web/build.sh
set -euo pipefail
cd "$(dirname "$0")"
out=../../web
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
sources=(../src/preprocess.cpp ../src/preprocess_center.cpp shortcut.cpp prep_web.cpp)
rename=-Dpreprocess_imagenet_center=preprocess_original

wasm=(--target=wasm32-unknown-unknown -mbulk-memory -O3 -DNDEBUG -std=c++17
    -isystem shim -isystem /usr/include/c++/13 -isystem /usr/include/x86_64-linux-gnu/c++/13
    -isystem /usr/include -isystem /usr/include/x86_64-linux-gnu -I../include -I.)
for file in "${sources[@]}" runtime.cpp; do
    clang++ "${wasm[@]}" -c "$file" -o "$tmp/$(basename "$file" .cpp).o"
done
clang++ "${wasm[@]}" "$rename" -c original_center.cpp -o "$tmp/original.o"
wasm-ld --no-entry --strip-all --export=load --export=prepare "$tmp"/*.o -o "$out/prep.wasm"
chmod 644 "$out/prep.wasm"

native=(-O3 -DNDEBUG -std=c++17 -I../include -I.)
g++ "${native[@]}" "$rename" -c original_center.cpp -o "$tmp/original.native.o"
g++ "${native[@]}" "${sources[@]}" reference.cpp "$tmp/original.native.o" -o "$tmp/reference"

{
    echo "# Written by native/web/build.sh. Do not edit."
    echo "# Source files, SHA-256:"
    (cd ../.. && sha256sum native/include/asl/preprocess.hpp native/src/preprocess.cpp \
        native/src/preprocess_center.cpp native/web/*.cpp native/web/*.hpp web/prep.wasm)
    echo "# Desktop build output: width height version (0 original, 1 new, 2 shortcut) SHA-256"
    for size in "1164 660" "1242 375" "375 1242" "641 479" "224 224" "257 301" "7 1" "1 1"; do
        for version in 0 1 2; do
            # shellcheck disable=SC2086
            echo "$size $version $("$tmp/reference" $size $version | sha256sum | cut -d' ' -f1)"
        done
    done
} > expected.txt
