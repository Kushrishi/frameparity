# Results

The results in full, as listed in the README until 26 December 2026. The README keeps the short version. Every result with its limits is also in the [trust report](../trust/README.md).

## Image preparation

The new C++ image preparation skips pixels the model never sees. The stage took **80.1% less time** (95% interval 78.8 to 80.8), about five times as fast, and the whole run **13.0% less time** (10.2 to 15.1), with **bit-identical model outputs** in every run.

- Measured on a real 108-frame KITTI driving recording, 40 randomized pairs of runs, one cloud host (4 vCPU Xeon), MobileNetV2 on ONNX Runtime CPU with one thread.
- Decode and inference, which the change does not touch, showed no measurable change (their intervals include zero). That is a built-in check that the method is not picking up host noise.
- An open synthetic workload at the same image size lets anyone rerun it: 79.4% (79.3 to 79.7) for image preparation.
- Limits: one model, one recording. The open workload was also rerun on Apple silicon (M3 Max): 81.7% (81.6 to 81.8) less image preparation time, outputs identical, and on hosted Apple, Arm and x86-64 runners: 78.5% to 82.5% less time in all 40 pairs on each. Real KITTI frames are measured on one host only. Output equality is checked; accuracy and safety are not measured.
- Against common libraries, on the same frames and one thread ([plan fixed first](../native/PREP_HEAD_TO_HEAD_PROTOCOL.md), [result](../native/PREP_HEAD_TO_HEAD.md)): this is the only one of seven methods whose output matches its written contract bit for bit, and the faster of the two within its 1e-6 tolerance. OpenCV's C++ 8-bit resize is about three times faster, but it rounds differently, by up to 0.014.
- Against hyperfine and pyperf, with 10 runs of each build ([plan fixed first](../native/SPEED_CLAIM_COMPARISON_PROTOCOL.md), [result](../native/SPEED_CLAIM_COMPARISON.md)): the paired method made the fewest false speed claims between identical builds (1 of 40) but found small planted slowdowns least often, so it ranks second of three behind pyperf. Its earlier results used 40 pairs for much larger changes. A retest on another host read the same pairs with a signed-rank interval ([plan](../native/SPEED_CLAIM_RETEST_PROTOCOL.md), [result](../native/SPEED_CLAIM_RETEST.md)): it found the most slowdowns (41 of 50) but made 5 false claims in 40, above the plan's limit of 2, so the fix failed and the tool keeps its rule. pyperf and hyperfine made 8 and 9 false claims on that host.

Method, statistics and data: [native/PAIRED_BENCHMARK.md](../native/PAIRED_BENCHMARK.md). The first, three-pair measurement is in the [case study](../native/CONTROLLED_REPLAY_CASE_STUDY.md).

## A skin-lesion classifier on real dermoscopy images

The same check, fixed in advance and run on images the code never saw during development: 300 HAM10000 dermoscopy images and a 7-diagnosis skin-lesion classifier from [Prediction Diff's study](https://github.com/Kushrishi/prediction-diff/blob/main/docs/medical-device-update.md). Prepared images were identical for all 300, and the classifier's outputs were **bit-identical in all 80 runs**. Image preparation took **58.2% less time** (95% interval 57.8 to 58.3), less than on driving frames because these images are closer to square and less is cropped away. The whole run took 7.8% less time, though the model-stage control also moved by about 1%. Details: [native/DERMOSCOPY_REPLAY.md](../native/DERMOSCOPY_REPLAY.md).

## An 8-bit model, checked frame by frame

The replay tool can also run an 8-bit version of the model, calibrated on real frames, and report how far to trust it. On eight driving recordings kept aside from calibration (1,662 frames), inference took **67% less time** (95% interval 66 to 69) and the file 3.6 times smaller. Where the float model was sure of its answer, the 8-bit model agreed on 181 of 182 frames. Over all frames it agreed on 80.7%, mostly swapping near-tied classes, and the report ranks the frames most likely to have changed so a person can check those first. Details: [native/INT8_FIDELITY.md](../native/INT8_FIDELITY.md).
