# Comparison page

Runs the replay tool's original and current image preparation on one picture, in
the browser, and compares every output number. Plain files, no build step. Edit it
here: <https://kushrishi.com/examples/frameparity/> serves an unchanged copy of this
folder and is the address for search engines, and
<https://kushrishi.github.io/frameparity/> serves the same page.

| File | What it is |
| --- | --- |
| `prep.wasm` | The C++ code, built by [`native/web/build.sh`](../native/web/build.sh) from the files listed in `native/web/expected.txt` |
| `worker.js` | Runs both versions, compares the bits, times them |
| `app.js`, `index.html`, `style.css` | The page |
| `frames/` | Two frames from [comma2k19](https://github.com/commaai/comma2k19) (comma.ai, MIT, licence included) |
| `fonts/` | Inter (SIL Open Font License, included) |

**Versions.** The original is `native/src/preprocess_center.cpp` at `b010ca0`, byte
for byte. The new one is the file the tool uses now. The shortcut
(`native/web/shortcut.cpp`) was written for this page: it skips the smoothing, so
its output differs. It is not part of the tool or its results.

**Checks.** `tests/compare` confirms that `prep.wasm` was built from the sources in
the commit and gives the same bytes as the desktop build on 24 cases. After changing
a source file, run `native/web/build.sh`.

**Timing.** Fifteen rounds in alternating order, each long enough for the browser's
clock (at least 20 ms), shown as medians. These are one browser's times and are not
comparable with [the published results](../native/PAIRED_BENCHMARK.md).

**Frames.** Both are cropped above the bonnet to 1164 by 660, under the tool's
one-megapixel limit, and saved as WebP at quality 80. Day: segment
`b0c9d2329ad1606b|2018-08-02--08-34-47/40`, frame 680, brightened. Night: segment
`b0c9d2329ad1606b|2018-07-27--06-03-57/10`, frame 240, otherwise unchanged.
