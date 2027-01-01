# Video compression correction — 1 January 2027

Status: [PR #54](https://github.com/abdulhameed-developer/filecompresser/pull/54), application commit `dc2244b79ae5ff782d1d4bf59d5d66e1cc8b64db`. Local Chrome and authenticated built-in-browser hosted workflows, actual downloads, source/codec/build gates pass. Protected preview deployment `11f3b4a5-aa25-4754-b1ae-d7e3f74f716a` captures verified source `cb9274bc476b97d2a66689046ed9ced370ca9e78`. Production release awaits owner authorization and the normal protected process. Not a production release.

## Baseline and scope

The production source inspected for this change was `b42676562021798097aa1a1f41d3aed8cea97fa3`; the custom-domain release marker matched it. Work is isolated on `fix/video-compression-20270101`.

The supplied private clip was identified by its actual bytes, independently probed, and processed through the live `/video-compressor` interface before changes. It is 1,668,309 bytes, H.264 High/yuv420p, 720 × 1280, 660 frames at 30 fps, with stereo 48 kHz HE-AAC. Video duration is 22 seconds. Its source SHA-256 is `67d09ef37753fc39a4a9f596def1e7eb4556fa94ef90f2825c3f8173c5255881`.

The real production download was 1,259,586 bytes, with 124.3 seconds reported by the interface: 24.5% reduction. Its audio had been re-encoded from about 74 kbps to 128 kbps. The engine used fixed CRF 28 / `faster`, and the video tool had no exact-byte Target Size path. Source bitrate is not a visual-quality score; encoding at a higher audio bitrate cannot recover missing source detail.

No user media, frame, filename or audio is included in this repository, sent to a competitor, or sent to an external encoder. Local evidence is outside the source checkout. The competitor's reported sub-500 KB output is not available for independent format, resolution, frame-rate or quality comparison.

## Implemented behavior

- Recommended and Strong compression are separate quality choices. A bounded source workload estimate chooses between `fast` and `veryfast`; expensive sources use a less aggressive quality setting. This is a compute heuristic, not semantic content recognition or a claimed perceptual quality score.
- Compatible AAC tracks are copied by default, preserving their encoded audio. Non-AAC tracks require disclosed AAC conversion. Optional 64/48 kbps settings explicitly permit lower audio quality. Audio is never silently removed.
- Target Size uses two-pass H.264 bitrate allocation after accounting for every mapped audio track and MP4 overhead. A measured overshoot permits at most one correction using the existing analysis. All passes share a five-minute encoding budget.
- Actual output bytes must meet the exact requested limit. The queue independently rechecks Blob sizes, so an incorrect engine success flag cannot expose an oversized result as target success.
- Dimensions, orientation, display aspect ratio, declared frame count/rate, duration, audio track count/channels and relative audio/video start alignment are checked before success. No automatic resolution or frame-rate reduction is introduced. The existing explicit maximum-height setting remains available.
- An already-compatible original below the target is fully decoded before being retained byte-for-byte. A readable header is insufficient evidence of a valid video.
- Cancellation releases callbacks and owned temporary/pass files; failed attempts retain the source and prior successful results. WebM-to-MP4 keeps its compatibility conversion/remux path.

The encoder remains the existing pinned browser-local FFmpeg core. There is no new codec download, dependency, provider, upload endpoint, tracking or permission change. Its verified WASM SHA-256 is `584febef0d37a76379d5c2c53539250e78c250e2c5f2710493301ea55198d5ab`.

## Exact-clip measurements so far

| Path | Output bytes | Reduction | Measured runtime | Evidence boundary |
|---|---:|---:|---:|---|
| Existing production Recommended | 1,259,586 | 24.50% | 124.3 s | Actual live UI and downloaded MP4 |
| Candidate Recommended | 948,612 | 43.14% | 75.061 s | Real production engine and pinned WASM, direct Node transport |
| Candidate Target 500,000 bytes | 493,835 | 70.40% | 92.433 s | Real production engine and pinned WASM, direct Node transport |

These are individual trials under workstation load, not medians, p95, mobile performance or a guaranteed speed improvement. Direct Node transport replaces only the worker connection for codec QA; it does not certify the actual browser UI.

The strict target visibly sacrifices some fine detail. It must remain an explicit size-priority mode, not an invisible default. Native exploratory two-pass `medium` encoding produced 495,418 bytes with mean SSIM 0.977829; that was a separate native executable experiment, not a quality measurement of the final browser-WASM output. Visual inspection of the native comparison showed softer small text/blocking at the tight target. A smaller output is not proof of equal competitor quality.

Independent native decoding of the preserved candidate outputs confirms 720 × 1280 and all 660 frames. The AAC packet payloads (all 519 packets) match the previously verified native source copy. An additional check found that the older browser MP4 muxer retains 1,068 stereo samples (22.25 ms) of end padding that the native source decode trims. The entire shared decoded prefix is byte-identical; no AAC packet is re-encoded. This small container-padding difference is disclosed rather than claiming identical full decoded-audio hashes. Fresh exact-source playback/sync acceptance remains pending.

After an app restart, the original was no longer present at its previously verified Downloads path and the browser upload was cleared. Earlier source identity, probe, live download, codec outputs and native measurements are preserved. Repeat exact-input browser acceptance and a fresh original-versus-final quality comparison remain pending unless the original becomes available again. No original has been reconstructed from compressed outputs.

## Repeatable verification

`node scripts/video-compression-audit.mjs` exercises the actual video engine against the exact pinned WASM. Set `FFMPEG_PATH` and `FFPROBE_PATH` to installed native decoders when needed. It generates owned local fixtures, checks source-to-worker input hashes, downloads/writes actual outputs, fully decodes them independently, checks exact target bytes, frame count, dimensions, rotation/aspect, audio alignment and copied-audio PCM hashes, and records per-frame SSIM/PSNR. Recommended synthetic cases have a declared mean SSIM floor of 0.94 and minimum-frame floor of 0.85; these screens are not universal subjective-quality guarantees.

The corpus includes short, long, motion-heavy, silent, audio-bearing, already-compressed, rotated, anamorphic, odd-dimension, two-audio-track, explicitly compact-audio, WebM conversion, compatible remux, truncated input and recovery cases. A sparse oversized input is generated for UI rejection testing. `VIDEO_QA_SAMPLE` optionally adds a locally owned sample without uploading it. `VIDEO_QA_OUTPUT` controls the private evidence location; `VIDEO_QA_FILTER` selects a case.

Unit/integration tests additionally cover two-pass arguments, audio budgeting, bounded correction, failure/cancel cleanup, full decode of retained originals, the settings dialog, frozen applied options and queue-level byte enforcement. Existing image Target Size assertions are unchanged.

## Generated-corpus measurements

All dimensions, frame counts, aspect and audio alignment are independently checked. Kept AAC in these generated cases decodes to identical PCM. All owned virtual input/output/probe/pass buffers and callbacks are empty after every case, including expected refusals. These variants are not 21 independent natural-video scenes.

| Generated input / mode | Source bytes | Output bytes | Mean SSIM | Codec time |
|---|---:|---:|---:|---:|
| 6 s motion + audio / Recommended | 1,755,915 | 314,521 | 0.98301 | 9.104 s |
| Same input / Strong | 1,755,915 | 252,987 | 0.97457 | 8.547 s |
| Same input / 500,000-byte target | 1,755,915 | 483,667 | 0.99161 | 11.352 s |
| 90 s silent / Recommended | 2,526,189 | 623,299 | 0.97545 | 8.587 s |
| Same input / 500,000-byte target | 2,526,189 | 483,534 | 0.96215 | 12.705 s |
| Already optimized / Recommended | 21,751 | 21,751 | Identical original | 0.904 s |
| Two AAC tracks / 100,000-byte target | 177,057 | 91,290 | 0.99653 | 0.879 s |

The target intentionally uses its available size budget to retain more detail; it need not be smaller than Recommended, but must fit the exact requested limit. Compatible WebM/Matroska remux can be slightly larger because of container overhead; this is an accurately labeled conversion. No universal timing claim or competitor-quality equivalence follows from these synthetic measurements.

## Actual browser and download verification

The local production build was tested through `/video-compressor` in desktop Chrome with seven generated inputs: five valid inputs, one truncated MP4 and one sparse oversized file. This supplements, rather than replaces, the 21-case direct-codec corpus.

- Without opening Settings, the motion/audio fixture produces an actual 314,521-byte download (7.96 s displayed). Its downloaded hash exactly matches the independently measured Recommended corpus output.
- Target Size at 500,000 bytes produces an actual 483,667-byte download (11.7 s displayed), with unchanged 640 × 360 dimensions, 144 frames at 24 fps and one AAC track. Native full decoding passes.
- Cancellation during real first-pass analysis retains the prior 314,521-byte result. Retry visibly reloads the terminated engine and completes the exact target.
- A second source already below the target is fully decoded and retained as its original 142,526 bytes. The downloaded 619,040-byte ZIP passes CRC, contains only the two valid MP4 entries, and both entries independently decode and match their expected hashes. The target is per video, not per ZIP.
- A truncated MP4 is refused with an explicit full-decode error and no fake downloadable result. Removing it leaves the valid results intact. A 209,715,201-byte sparse MP4 is rejected immediately against the 200 MiB input limit; removing it recovers the workspace.
- An already-compressed 21,751-byte input is retained by Recommended. The actual original download matches its source hash, the badge says Original retained, and the displayed reduction is 0%.
- The related `/webm-to-mp4` interface processes both VP9 and compatible H.264/Matroska inputs. Actual 95,517- and 142,654-byte MP4 downloads decode correctly and match the direct-codec outputs. Their larger sizes are accurately labeled Format converted / larger, not compression success.
- The 390 × 844 modal measures 352 × 760 pixels without horizontal overflow. At 844 × 390 it measures 560 × 366 with a scrollable body. Custom `500.001 KB` displays exactly `500,001 bytes`; audio choices and Restore applied work. Escape restores focus to Settings. Viewport overrides were reset. Relevant video/converter console error/warning reads are empty.
- The two preserved exact-owner-clip candidate outputs both play to 22.121 seconds with `ended=true`, correct 720 × 1280 decoded dimensions and no reported media error in a separate local Chrome player. Playback was muted, so this is not a claim of human-listened audio sync or a repeat exact-source UI encode. Native packet/PCM and alignment evidence is separate.

All five individual browser downloads and both extracted ZIP entries were independently opened with the native decoder. Their SHA-256 values, byte sizes, frames, dimensions, duration and audio counts are retained in the linked receipt. No user video or frame is in the public evidence.

## Acceptance and release ledger

| Area | Current state |
|---|---|
| Exact live baseline and download | Passed |
| Exact owner-clip candidate shipped-WASM encode | Passed; preserved outputs also play fully in Chrome. Repeating that exact source through the candidate UI remains unavailable after original-file loss |
| Independent candidate decode/audio packets | Passed on both preserved outputs; 660 frames, identical copied AAC packets/shared PCM, disclosed 22.25 ms extra end padding |
| Final synthetic corpus | Passed 21/21 cases, including expected invalid-input refusals; 11 unique successfully processed source hashes. [Full generated-only results](evidence/2027-01-01/video/codec-corpus.json) |
| Full source tests/lint/types | Passed: 2,222 tests / 112 files; final affected 195 tests / 5 files and strict media scope 60 tests pass. Earlier interrupted/restricted runs retained |
| CMS/production build | Local app production/static build passed. Local CMS build stopped under memory pressure after an earlier loopback failure. Exact application CI completes CMS build, public/export and package checks |
| Actual desktop/mobile UI, download, batch ZIP, cancel/retry | Passed through desktop Chrome on the local production build, including 390 × 844 and 844 × 390 viewport layouts. The initial in-app upload failure was resolved by using Chrome. [Actual browser/download receipt](evidence/2027-01-01/video/chrome-acceptance.json). Physical-phone speed is not certified |
| Safari, Firefox and physical phone performance | Not tested |
| Equivalent competitor output and quality | Not tested; no competitor upload authorized |
| Protected PR and exact-head CI/preview | Application CI [53108990289](https://github.com/abdulhameed-developer/filecompresser/actions/runs/53108990289) passes on `dc2244b`; evidence head `7c8426a` also passes exact CI [53114839670](https://github.com/abdulhameed-developer/filecompresser/actions/runs/53114839670). [Application receipt](evidence/2027-01-01/video/application-ci.json). Connected Cloudflare readback confirms preview skipped with `branch_config`: this branch is absent from the ten existing includes. Adding one protected preview branch requires the owner decision; hosting/security settings are unchanged |
| Protected hosted browser acceptance | Passed on `cb9274b` / preview `11f3b4a5`: real Recommended and 500,000-byte Target downloads independently decode and exactly match local expected hashes; mobile modal and console checks pass. [Receipt](evidence/2027-01-01/video/hosted-preview.json) |
| Production release and actual production downloads | Not released; owner release decision and exact final-head gates remain required |

Recovery: a complete local source bundle was independently restored and checked with `git fsck --full`. Baseline bundle SHA-256: `4f6a95474dafe5af4ff442f55c282db2afddd9362542e8e6bde04bf493f73f0a`. Its restored feature/base reference resolves to `b42676562021798097aa1a1f41d3aed8cea97fa3`. Final source and private benchmark checkpoints are outside this checkout. Existing recovery archives and unrelated working trees remain intact.

Connected hosting readback identifies unchanged production deployment `8796999d-0e12-4ae8-a085-5674bd9b036a` at source `b42676562021798097aa1a1f41d3aed8cea97fa3`. Existing Access application `7455a3d7-68f4-452a-9e78-0daf6b3b7958` covers `*.filecompresser.pages.dev`. The current skipped preview is not a hosted acceptance or release. [Hosting readback](evidence/2027-01-01/video/hosting-readback.json).

The final PR head must pass its own required CI after this evidence/documentation follow-up. The application receipt above is not presented as a check for a different Git commit. No merge, deployment, branch-protection change or production verification of the new behavior has occurred.

## References

- [FFmpeg libx264 options](https://ffmpeg.org/ffmpeg-codecs.html#libx264).
- [FFmpeg advanced video options](https://ffmpeg.org/ffmpeg.html#Advanced-Video-options), including two-pass encoding. Bitrate requests are estimates; actual output bytes decide acceptance.

## Protected hosted acceptance — 1 January 2027

The owner approved appending only `fix/video-compression-20270101` to the existing protected preview branch includes. Independent API readback confirmed that production branch, other source/build/deployment settings, domains and the Content Review exclusion were unchanged. Existing Access rules remain in place. The normal Git-linked retry built and deployed `cb9274b` successfully as preview `11f3b4a5-aa25-4754-b1ae-d7e3f74f716a`. Actual initial browser navigation reached Access authentication; after owner sign-in, the built-in browser opened the tool. Dashboard authentication and preview authentication were verified separately.

The served `REVIEW_PREVIEW_ONLY.json` confirms the exact source, `sourceMatchesCommit: true`, no draft routes and `indexable: false`. Through the hosted `/video-compressor` entry point, the generated 1,755,915-byte motion/audio source produced an actual Recommended download of **314,521 bytes** and an explicit 500,000-byte Target download of **483,667 bytes**. Both SHA-256 hashes exactly match the corresponding local pinned-core outputs. Independent native full decoding passes for both: 640 × 360, 144 frames at 24 fps, 6 seconds and one AAC audio track.

The hosted 390 × 844 settings dialog measures 352 × 760 without horizontal overflow; target, kept AAC and original-dimensions controls are visible. The temporary viewport override was reset. Relevant browser error/warning reads are empty. These are hosted default/target and mobile-layout checks; local cancellation, recovery and batch tests remain separately identified. Fresh exact-owner-source encoding, subjective audio listening and physical-device performance are still not certified. No production merge or deployment is implied by this preview acceptance. Current-head CI `53130110361` passes for cb9274b; any documentation successor must pass its own checks before merge.
