# FrameParity

[![CI](https://github.com/Kushrishi/frameparity/actions/workflows/ci.yml/badge.svg)](https://github.com/Kushrishi/frameparity/actions/workflows/ci.yml)
[![Native CI](https://github.com/Kushrishi/frameparity/actions/workflows/native-ci.yml/badge.svg)](https://github.com/Kushrishi/frameparity/actions/workflows/native-ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25742065.svg)](https://doi.org/10.5281/zenodo.25742065)

**Can image preprocessing run faster without changing an AI model’s answers?**

Software resizes and crops each picture before an AI model sees it. FrameParity checks whether making this step faster changes the model’s answers. It runs one camera recording through two versions of this step and reports any change in outputs or speed.

[Try it](https://kushrishi.com/examples/frameparity/) · [Write-up](https://kushrishi.com/research/frameparity) · [How far to trust this](trust/README.md) · [Benchmark method](native/PAIRED_BENCHMARK.md) · [Status](docs/status.md)

![A drawing of a camera lens with an orange ring.](docs/assets/overview.png)

*A drawing, not a specific camera.*

## Try it

### In your browser

[Compare the old and new code](https://kushrishi.com/examples/frameparity/) on a road frame or your own picture. The page runs this tool's C++ code, shows whether any number changed and how long each version took, and includes a faster shortcut that does change the picture. Its times are your browser's own, not the results below ([how it works](web/README.md)).

### Native replay tool, from source

Needs a C++17 compiler, CMake 3.25 or newer, Python 3 and libpng headers. The last command builds the tool, runs the tests and checks the [worked example](native/WORKED_EXAMPLE.md):

```bash
git clone https://github.com/Kushrishi/frameparity
cd frameparity/native
cmake --workflow --preset first-run
```

It ends with `100% tests passed`. CTest reports `mcap_import` as skipped unless `mcap==1.7.0` and `Pillow==12.3.0` are installed. From the same folder, `./build/first-run/asl-replay --help` lists the commands and `--version` prints the version and commit.

The [worked example](native/WORKED_EXAMPLE.md) shows each step and its output: the tool accepts the bundled recording and refuses two tampered copies. With ONNX Runtime (three more commands, on the same page) it replays the recording twice, finds the runs identical and catches an edited result.

With CMake 3.20 to 3.24, run the steps by hand from the main `frameparity` folder:

```bash
cmake -S native -B native/build -DCMAKE_BUILD_TYPE=Debug
cmake --build native/build
ctest --test-dir native/build --output-on-failure
./native/build/asl-replay validate-manifest native/examples/manifest.tsv
```

### Native replay tool, prebuilt

Download `asl-replay-linux-x64` or `asl-replay-osx-arm64` from the latest [Native package run](https://github.com/Kushrishi/frameparity/actions/workflows/native-package.yml) that ran weekly or by hand (pushes build Linux only; Artifacts, GitHub sign-in needed), unpack it and run `python3 ./bin/asl-example first-run`. ONNX Runtime is bundled; Linux needs libpng and macOS needs `brew install libpng` ([details](native/BINARY_PACKAGE.md)).

Next: [build with ONNX Runtime and run the synthetic example](native/USABILITY.md), then [compare your own recording and open it in Rerun](native/INSTALLED_RECORDING_WORKFLOW.md).

## Results

The new C++ image preparation skips pixels the model never sees. The stage took **80.1% less time** (95% interval 78.8 to 80.8), about five times as fast, and the whole run **13.0% less time** (10.2 to 15.1), with **bit-identical model outputs** in every run.

| Question | Data | Result |
| --- | --- | --- |
| Is it faster with the same outputs? | 108 KITTI driving frames, 40 randomized run pairs, one cloud host | 80.1% less preparation time, outputs identical |
| On other hardware? | Open synthetic workload on Apple, Arm and x86-64 machines | 78.5% to 82.5% less, outputs identical |
| On medical images? | 300 HAM10000 dermoscopy images | 58.2% less (57.8 to 58.3), outputs identical in all 80 runs |
| Against common libraries? | Seven methods, same frames | The only one that matches its written contract bit for bit. OpenCV's 8-bit resize is about three times faster but rounds differently |
| Does the timing method avoid false speed claims? | Against hyperfine and pyperf | Second of three behind pyperf; a retest of a proposed fix failed, so the rule is unchanged |

Limits: the main result is one model and one real recording, timed on one host. Output equality is checked; accuracy and safety are not measured.

Every result, including the 8-bit model check: [docs/results.md](docs/results.md). Method, statistics and data: [native/PAIRED_BENCHMARK.md](native/PAIRED_BENCHMARK.md).

## How it works

1. A manifest lists every frame with its timestamp and SHA-256 hash; the runner refuses anything that does not match.
2. Each preprocessing version decodes, resizes and normalizes the frames and runs the same ONNX model.
3. Python tools match the two runs frame by frame: order, predictions and per-stage timing.
4. An optional adapter writes a [Rerun](https://rerun.io) file so you can step through any changed frames.

Recordings can come from KITTI or from an [MCAP log](native/MCAP_IMPORT.md) (ROS 2 or Foxglove image topics, no ROS install needed). This is not a simulator: it replays recorded frames through a model. Rerun is the viewer; this tool supplies the checked inputs, tested preprocessing and the comparison.

## Route planner (a separate demo)

The repository also holds a browser route planner. It is a separate demo, not part of the result above.

Open the [route planner demo](https://kushrishi.com/examples/route-planner), or run it locally with Node.js:

```bash
npm ci
npm test
npm run dev
```

Then open `http://localhost:5173/frameparity/planner/`. Edit the grid and watch BFS, A* and Dijkstra replan; compare a Kalman filter with a range-based estimator; export telemetry as JSON or CSV for [analysis in Python](analysis/README.md).

## Repository layout

| Folder | Contents |
| --- | --- |
| `web/` | Browser comparison page and the compiled preparation code |
| `planner/`, `src/` | Browser route planner (TypeScript, React, Vite) |
| `tests/` | Browser end-to-end tests and the check on the compiled code |
| `analysis/` | Python telemetry analysis and a numerical audit |
| `native/` | Replay tool: C++ in `src/` and `include/`, Python in `tools/`, tests in `tests/`, guides and studies as `.md` ([list](native/README.md#pages-in-this-folder)) |
| `native/records/` | Dated validation and release-readiness records |
| `docs/` | Results, architecture, status, figures and benchmark data |

## Known issues

- Prebuilt packages cover Linux x64 and Apple-silicon macOS only, and are tested by unpacking on a clean CI runner, not yet by an outside user. Reopening saved Rerun sessions is untested.
- One earlier run left temporary `.partial`/`.lock` files behind for an unknown reason; the tool now detects them and stops.

Details: [release checklist](native/records/RELEASE_READINESS_2026_10.md).

## How I work

I set the question for each project, for most results fix the test plan and the held-out data in the repository before the main results are run, and decide what the results show, including when a method fails. AI tools were used to assist with software development and technical implementation, including code generation, debugging and refinement. I decide which changes are kept, and I am responsible for every result. Reporting each measurement with its uncertainty is a habit from my training in geomatics.

## Cite and license

Cite the archived release, DOI [10.5281/zenodo.25742065](https://doi.org/10.5281/zenodo.25742065) (all versions; the page lists the DOI of each), or use [CITATION.cff](CITATION.cff). Source code is under the [MIT License](LICENSE). ONNX Runtime, MobileNetV2, KITTI, libpng and Rerun are third-party components with their own terms; private recordings are not distributed here.

Questions, a bug, or used it in your own work? [Open an issue](https://github.com/Kushrishi/frameparity/issues/new/choose).
