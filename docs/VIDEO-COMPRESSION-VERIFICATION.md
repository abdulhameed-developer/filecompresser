# Video compression correction — 1 January 2027

Status: implementation and local acceptance in progress. Not a production release.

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

## Acceptance and release ledger

| Area | Current state |
|---|---|
| Exact live baseline and download | Passed |
| Exact candidate shipped-WASM encode | Passed; browser UI still pending |
| Independent candidate decode/audio hash | In progress |
| Final synthetic corpus | In progress; prior pass required a QA correction for missing streaming-container duration |
| Full source tests/lint/types | In progress; first full run interrupted by app restart |
| CMS/production build | In progress; initial loopback permission failure retained |
| Actual desktop/mobile UI, download, batch ZIP, cancel/retry | Pending |
| Safari, Firefox and physical phone performance | Not tested |
| Equivalent competitor output and quality | Not tested; no competitor upload authorized |
| Protected PR and exact-head CI/preview | Pending |
| Production release and actual production downloads | Not released |

Recovery: a complete local source bundle was created and verified before publication work. Independent restore verification and the final candidate checkpoint are recorded outside this checkout. Existing recovery archives and unrelated working trees remain intact.

## References

- [FFmpeg libx264 options](https://ffmpeg.org/ffmpeg-codecs.html#libx264).
- [FFmpeg advanced video options](https://ffmpeg.org/ffmpeg.html#Advanced-Video-options), including two-pass encoding. Bitrate requests are estimates; actual output bytes decide acceptance.
