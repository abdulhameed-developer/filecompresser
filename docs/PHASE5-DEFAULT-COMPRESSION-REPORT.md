# Phase 5 — default image compression

Date: 2 December 2026 (Asia/Karachi). Status: implemented and locally verified candidate; protected release review pending. **Not published.**

## Baseline and recovery

The public `/release.json`, GitHub `main` and `content-review` were independently rechecked at `329f13e81c2574e17b5cb2ea6452e5f14f822a4b`. Cloudflare's native dashboard showed successful production deployment `43d2462c-afff-42b1-bc97-f303e9b3a3e9`. The Phase 4 documentation checkpoint `78beec4` was preserved by a normal fast-forward before the new work. The isolated work branch is `phase5/default-images-20261202`. The existing verified Phase 4 recovery packages remain unchanged; a new pre-change Git bundle was verified locally.

## Exact reported 1.9 MB comparison

**BLOCKED: the exact three-file set cannot be identified.** Searches found several similarly named local PNGs, including a 1,959,577-byte 816×1456 file. Independent comparison showed that the other similarly named files depict different content, so their sizes cannot establish an original/output pair. The owner said they could not remember which files were used. No 270 KB output was identified. No exact reproduction, competitor quality judgment or 270 KB achievement is claimed. These private candidate images were not supplied to competitors or committed to the public repository.

The private candidate ledger records hashes, format, dimensions, metadata/profile presence and pair differences. Broader controlled fixtures are used below; they do not replace the missing exact reproduction.

## Root causes

- The ordinary interface explicitly selected Balanced JPEG/WebP and normalized absent quality into a fixed 82 setting. Merely adding an adaptive engine policy would therefore have left it overridden.
- PNG defaulted to structural lossless optimization. Its optional Smart candidate used a strict maximum color-error limit that rejected a useful photographic candidate despite acceptable aggregate measurements.
- Mixed batches, settings resets, dispatch validation and applied-setting labels had separate defaults that needed to agree.
- Source JPEG quantization information was not used to avoid repeated lossy generations.

The production byte formatter was already decimal: 1 KB = 1,000 bytes and 1 MB = 1,000,000 bytes. For example, 1,959,577 bytes displays as 1.96 MB, while a binary display can round 1.87 MiB to 1.9. This explains a possible display discrepancy; it is not proof about the owner's unidentified file. Exact-byte explanations were added without altering the selected file's bytes.

## Implemented strategy

Recommended is an actual new engine mode. Fixed Balanced, High quality, Maximum and exact Target Size remain explicit alternatives. The initial action, resets, every image route and mixed queues use the same recommended configuration without injecting a fixed quality override.

JPEG uses the existing MozJPEG implementation and its optimized coding/progressive defaults. Bounded measurements of neighboring pixels and sampled colors guide the quality policy. Continuous-tone images use quality 78, with a measured fidelity floor of 80 at display areas up to 1.2 MP or at least 8 MP. Predominantly flat/edge content uses 82; dense colored detail uses 88 with full chroma. These are corpus-calibrated heuristics, not universal optimal settings. The resolution floor repaired three measured quality shortfalls; the earlier smaller quality-78 candidates are not the final results for those files.

Exact recognized IJG/MozJPEG quantization tables permit conservative source-generation protection; custom tables remain unknown, rather than receiving a fabricated universal quality percentage. Recognized JPEGs at or below the selected automatic setting (with a floor of 80) are retained or receive scan-preserving metadata cleanup. A real repeat test caught text82 being re-encoded a second time; the final cutoff repairs it. A small saving is not automatically worth another lossy generation. Target, fixed presets and intentional custom quality remain separate.

PNG Recommended compares a verified lossless candidate with a bounded, content-aware color-reduction attempt. Flat/edge content starts at 128 colors with one 256-color recovery when rejected; other content starts at 256. The recommended guard requires exact checked alpha, at least 40 dB composite PSNR and bounded maximum composite color error. Smart retains its original, more conservative guard. High-precision inputs keep the verified lossless path. Accepted color-reduced output is explicitly identified as lossy; gradients failing the guard keep the lossless candidate. There is no silent format or dimension change.

WebP has a separate photographic/edge quality policy. The existing browser WebP encoder remains in use; this implementation does not claim control of native libwebp effort or lossless parameters that the browser API does not expose. Transparent WebP now checks alpha values, extending the earlier presence-only check.

Results expose actual output format and compression kind, retain the existing comparison view, actual bytes/reduction, downloads and recovery. A PNG format recommendation remains advisory; a conversion requires the user's explicit choice. Normal compression does not require opening Settings.

## Research and real competitor outputs

The current [ImageCompressor homepage](https://imagecompressor.com/) and [how-to](https://imagecompressor.com/how-to) document quality 80 and quantization-table analysis for JPEG, and palette reduction for PNG. These are provider claims, not independent proof. Actual default browser processing and individual downloaded outputs were obtained for all 33 controlled fixtures, in two batches because the interface accepted 20 at once. The PNG control displayed Colors 50; this is recorded as observed UI, not assumed to mean 50 palette entries. The initial Save All operation only yielded one captured download; subsequent individual downloads and a fresh-tab recovery supplied the actual retained outputs. Failed/uncaptured attempts are excluded from successful output counts and speed claims.

Fresh [TinyPNG](https://tinypng.com/) downloads cover eight generated fixtures with automatic conversion unchecked. Fresh [Squoosh](https://squoosh.app/) default MozJPEG 75 produced the identical landscape JPEG at 373,881 bytes. Previous iLoveIMG/11zon/FreeConvert evidence remains separately dated; it is not relabeled as a fresh Phase 5 run. Private user files were never uploaded. Generated and licensed fixture provenance and exact hashes are retained in the corpus manifest.

Primary codec references: [jSquash JPEG options](https://github.com/jamsinclair/jSquash/blob/main/packages/jpeg/meta.ts), [MozJPEG quantization implementation](https://github.com/mozilla/mozjpeg/blob/master/jcparam.c), and [Google WebP API](https://developers.google.com/speed/webp/docs/api).

## Benchmark and quality acceptance

The lab contains 33 fixtures: 15 preserved prior inputs and 18 added variants. It includes photos, text/screenshots, flat graphics, continuous alpha, gradients, fine detail/noise, existing lower-quality files, WebP and 16-bit/profile/orientation cases. Photographic variants include two source scenes at different resolutions/encodings; these are not 33 independent photographic subjects.

Independent decoding records actual formats, dimensions, bytes, input/output SHA-256, alpha equality, profile/orientation metadata, PSNR, Gaussian SSIM and five-scale luma MS-SSIM. Pixel/sample equality is checked where lossless precision is expected. These metrics are not a claim that every visual change is invisible. Actual comparison sheets must also be reviewed.

The final engine is committed in `c7b7dd2`, with pipeline SHA-256 `de11b43bbd2acf466033ab34e3c0e8933da99a942f143672003be069699e25b0`. The built and served worker files match source byte-for-byte. The final 33-file real-worker replay passes; old/new/ImageCompressor quality evidence covers all 33 pairs each, TinyPNG eight and Squoosh one: **108 provider records covering 89 unique input/output hash pairs**. Nineteen repeated pairs reuse independently decoded measurements only when both hashes match exactly. Old baseline runs have three actual outputs per fixture.

All figures below are actual bytes; each row keeps the same original format and display dimensions. The competitor column is the current ImageCompressor default, not a mixed-format best-case value.

| Input | Original bytes | Old default | New default | ImageCompressor | New reduction | New RGB SSIM / luma MS-SSIM / PSNR dB |
|---|---:|---:|---:|---:|---:|---|
| JPEG portrait | 1,097,638 | 210,656 | 159,240 | 201,045 | 85.49% | .944461 / .994037 / 38.31 |
| JPEG large portrait | 2,542,820 | 874,470 | 820,862 | 823,953 | 67.72% | .971457 / .995491 / 42.44 |
| JPEG landscape | 2,203,552 | 537,914 | 415,134 | 517,056 | 81.16% | .896331 / .990855 / 33.08 |
| Photographic PNG | 1,367,176 | 1,367,176 | 431,278 | 429,598 | 68.45% | .974811 / .997078 / 40.44 |
| Screenshot PNG | 3,890,236 | 83,020 | 41,358 | 35,722 | 98.94% | .999993 / .999998 / 62.11 |
| Continuous-alpha PNG | 74,504 | 29,945 | 11,431 | 12,904 | 84.66% | .999601 / .999926 / 61.57 |
| Photographic WebP | 362,206 | 132,326 | 93,892 | 120,470 | 74.08% | .909970 / .988204 / 34.07 |
| Adversarial colored-noise JPEG | 1,522,541 | 375,799 | 728,211 | 370,063 | 52.17% | .972162 / .998141 / 23.67 |

The photographic PNG is within **0.4%** of the competitor's bytes, with measured RGB SSIM .974811 versus .968809. The screenshot remains larger than the competitor's result; its stronger measured fidelity is disclosed rather than calling it the smallest. The new noise JPEG is deliberately larger than the old/competitor outputs: full-chroma encoding avoids their severe color-detail loss. TinyPNG's transparent result is 11,786 bytes but changes alpha; the new 11,431-byte result preserves alpha. This is a format-specific fidelity comparison, not a dismissal of the competitor's useful opaque-image results.

For the eight compressible JPEG photo variants, **8/8** meet the byte threshold of at most 115% of the smallest measured competitor, with no more than .01 lower RGB SSIM and .005 lower luma MS-SSIM in the declared paired screen. Squoosh's 373,881-byte landscape is included in that comparison. This numerical screen and visual review support the measured cohort, not a population-wide 80% guarantee. The corpus has two photographic source scenes; broader independent photographs remain a limitation.

The 33 ordinary defaults preserve output format, oriented display dimensions and exact alpha, and none returns a larger same-format file. The 16-bit PNG preserves raw sample hashes; its RGBA8 display metrics alone are not used as full-depth proof. Gradients rejected by the PNG quality guard retain their lossless candidate. Already efficient lower-quality JPEGs, WebP graphics and other nonbeneficial cases retain originals. JPG and JPEG routes share the same JPEG engine; they are not claimed as two different algorithms.

Target Size searches and final hard byte checks remain separate; recommended candidate work is not inserted into the target path. Exact original/output hashes, provenance, full metrics, classifications, quality settings and source binding are in [the sanitized evidence](evidence/2026-12-02/phase5/benchmark-summary.json).

### Visual inspection

Actual original/result native crops and amplified differences were inspected for portrait texture, photographic PNG detail/clouds, transparent edges/text, gradients and dense noise. The final large-portrait native skin crop was also checked against the real competitor output. Slight lossy texture changes remain; no claim of identical pixels is made for lossy modes. Evidence: [JPEG portrait](evidence/2026-12-02/phase5/jpeg-portrait-comparison.png), [PNG photograph](evidence/2026-12-02/phase5/png-photo-default-comparison.png), [alpha/lettering](evidence/2026-12-02/phase5/png-alpha-comparison.png), and [the actual one-click PNG workspace](evidence/2026-12-02/phase5/native-default-png.png).

### Measured processing performance

Three alternating before/after trials use the actual `compressImage` client, fresh contexts for cold work, and the source-owned retained worker for warm work. Each of the four fixtures has three cold and three warm observations per profile: **48 real outputs**. All six outputs per fixture/profile match. The new timing profile was measured on the earlier pipeline `2eab1ddf0801cf5ae0d9509db51ad649db12fd9294470e344b968ff347390214`; its four named outputs are byte-identical to the final replay. These are earlier byte-equivalent candidate timings, not fresh timings on the final `de11b43` source. Cold includes initialization, decoding, encoding, verification and delivery; warm reuses the initialized worker. These stages are not independently isolated. Local input selection has no file upload to our server; competitor upload/encoding time was not separately measured.

| Fixture | Old cold / warm median ms | New cold / warm median ms |
|---|---:|---:|
| Portrait JPEG | 712 / 585 | 600 / 476 |
| Photographic PNG | 1,670 / 1,370 | 3,371 / 2,944 |
| Transparent PNG | 1,096 / 679 | 2,007 / 1,444 |
| Photographic WebP | 238 / 184 | 247 / 181 |

PNG's better byte reduction costs additional quantization and verification time; it did not become faster. The native built-in-browser PNG example took 4.25 seconds during concurrent QA and downloaded the exact 431,278-byte output. It is not the quiet median. Three samples do not justify a reliable p95. No universal two-second promise, cross-provider encoding-time ranking or peak-memory improvement is claimed. Host memory pressure was observed; heavy checks were serialized. Worker reuse is verified, but physical-device memory high-water marks were not measured.

### Regression, safety and other tools

- Final frozen application: **1,659 tests / 87 files pass**, followed by lint, type checking, CMS security, 29-record semantic/JSON validation, editorial rules, CMS/production static build, post-build types, public allowlist, 28-served-route export crawl and packaging. Prohibited editorial vocabulary rules are unchanged.
- Canonical Chromium workflow suite: **79/79 real-output checks pass**, including all tool families, specialist image defaults without opening Settings, advanced presets, Target Size, actual individual/batch downloads, format conversion, invalid/oversized input, cancellation/retry, mixed queues and archive integrity. Firefox, WebKit and 390×844 Chromium touch emulation each pass **6/6** specialist-image/default mixed-output checks. Responsive workspaces pass **24/24** (six image/general routes × 320/390/768/1440); **12 axe checks report zero violations**. Native 320px Settings, Escape focus restoration, actual comparison and downloaded PNG bytes were also inspected. [Browser receipts](evidence/2026-12-02/phase5/browser-regression-summary.json), [320px settings](evidence/2026-12-02/phase5/settings-320.png), [320px comparison](evidence/2026-12-02/phase5/comparison-320.png).
- Firefox saved the retained WebP and opened that saved file without the original-page Download event. An empty, explicitly owned output directory, new file timestamps, same-origin download-anchor observation, exact source bytes/hash and independent decoding proved delivery. Only the QA harness was corrected; unsupported slice/materialization/MIME/anchor workarounds were rejected. Initial event-only failures and a terminated local preview's connection-refused attempt remain excluded receipts, rather than falsely reported product failures. Final browser runs have no recorded page errors, failed resources or capture errors in their declared scopes.
- Real repeated text82/noise88 processing: four follow-up operations keep exact bytes with **zero further encodes**. Three injected optional-codec/fresh-worker recovery checks pass, including safe failure of a requested PNG-to-JPEG conversion when full-color encoding is unavailable.
- The first concurrent full suite had one existing five-second editorial timeout; the unchanged deadline passed when checks were serialized. A new advisory-test TypeScript assertion was corrected without weakening its meaning. Those failed attempts remain in private evidence.
- The dependency gate detected an unreviewed `ws` advisory before publication. Only the compatible lock record changed from 8.22.1 to 8.23.1, with official registry integrity and unchanged other package records. Production audit is **0**, critical **0**; existing development advisories and the verified Zod backport disposition remain qualified. No security exception was added. One local build was deliberately interrupted before this fix, then the frozen build passed. Existing React 18/Next compatibility and outer-lockfile notices are not hidden.
- Fresh non-image source evidence passes **46 media cases** (45 valid outputs and one expected rejection), **four PDF cases × three trials**, and **500-file ZIP round trips × three trials**. Ordinary audio is genuinely tested at its default 192 kbps, correcting the earlier benchmark's explicitly requested 96 kbps. GIF animation/frame timing/loops, media codecs/duration, PDF text/forms/attachments/rendered scan and archive byte integrity have independent checks. Node codec timings are not browser cold-start timings. See [the non-image receipt](evidence/2026-12-02/phase5/nonimage-summary.json) and [fourteen-tool audit](PHASE5-TOOL-DEFAULTS-AUDIT.md).
- No external processing endpoint, tracking, filename analytics, resizing or added app dependency was introduced. Ads and Cloudflare RUM remain disabled. Source uploads and user data remain unchanged.

MS-SSIM uses the declared Gaussian, encoded-luma, pooling and normalized-weight method. Three nontrivial vectors match an independent `sewar` per-scale implementation within 6e-15 under matching conventions. Whole-library pooling conventions differ; Butteraugli or universal certified perceptual equivalence is not claimed. `sewar` is QA-only, outside the app dependencies.

## Publication gate

GitHub currently requires the `check` status, one approving review and approval of the last push. The signed-in owner cannot approve their own PR; the owner is currently the repository's only collaborator. This phase must not use the historical sole-owner administrative exception or weaken those requirements. Passing local checks or a protected preview will not be called a production release. Until independent approval and a normal merge occur, live remains Phase 4 and updated CMS content is review-branch content only.

### Release checkpoint

Application commits: `dd32cf9` (default engine/UI/content), `9eb1ceb` (explanation regressions), `c7b7dd2` (final fidelity/reprocessing and compatible dependency fix). The final application build and browser checks use `c7b7dd2`; subsequent evidence/documentation commits must leave those application paths byte-identical. Local preview: `http://127.0.0.1:3510`. This is a local CMS build with no production release marker and must not be deployed as the hosted editor artifact.

The five specialist image guides received a final content-only cleanup in `9df0f2c` after those processing checks: one Compress instruction per usage list, optional Settings guidance afterward, and an explicit Recommended PNG quality disclosure. The fresh local CMS/static build, post-build types, public allowlist, 28-view export crawl and packaging pass on that commit; the corrected instructions were reloaded in the native browser. The benchmarked encoder and interaction source are unchanged.

[PR 8](https://github.com/abdulhameed-developer/filecompresser/pull/8) is ready for independent review. [GitHub CI 46830638727](https://github.com/abdulhameed-developer/filecompresser/actions/runs/46830638727) passes on exact `9df0f2c62696ef9e89e8c2e6550b6bd9bc44ed54`; [CI 46831847637](https://github.com/abdulhameed-developer/filecompresser/actions/runs/46831847637) also passes on documentation checkpoint `f3a9b7c38f9e509c8ba5a55f5f0ffa6de8e22de6`. Cloudflare preview attempt `5b055d72-96af-4578-b07e-558228033ea3` was **skipped, not build-failed**: its custom preview allowlist only contained prior Phase 4 branches and `content-review`. The exact Phase 5 branch was added and saved/read back under the unchanged Cloudflare Access requirement; main and automatic production rules were unchanged.

Protected deployment `a4013dcd-a90e-4353-a185-004e434e5f48` succeeds in 2m47s on exact `f3a9b7c`. The owner completed Access sign-in. The [protected branch preview](https://phase5-default-images-202612.filecompresser.pages.dev/png-compressor) serves the exact owner marker with `sourceMatchesCommit:true`, no selected drafts and `indexable:false`. Its ordinary PNG workflow, without Settings, downloads the actual 431,278-byte PNG. Independent decoding confirms 1280×575 and SHA-256 `f41e71b4bca21dde03ecafd35422067345b1e848fc34ddd6c9af27b2a29ddebf`, exactly matching the accepted output. The alias run has no recorded console warnings/errors. [Hosted receipt](evidence/2026-12-02/phase5/hosted-preview-summary.json), [actual hosted result](evidence/2026-12-02/phase5/hosted-default-png.png).

Earlier immutable-host attempts are retained: two source-marker navigations fail with `ERR_QUIC_PROTOCOL_ERROR`, and the lazy settings chunk fails twice. Try again restores selection, but the repeated immutable-host attempt still fails. The branch alias subsequently loads and processes successfully; this does not prove a universal network repair or complete hosted fourteen-tool rerun. No network/security protections were weakened. Subsequent evidence-only commits must retain the tested application bytes and receive their own CI check.

Recovery checkpoint `f3a9b7c` has a verified Git bundle and an independent empty clone/fsck; all 728 source archive files match the clone byte-for-byte. Source archive SHA-256: `a03a8cdfdf3a05a1928067831a165b158ef17b41b6a30df46dd84c18d1dbc24a`. The existing paired codec/source archive is copied and hash-verified without altering the original. The separate 348-file benchmark recovery archive independently extracts and verifies every hash/size, including 222 actual output references; SHA-256: `4aaaa8280bbad357de726a9e4106312028e633188ef98ed1192f0133901915a3`. Private owner candidates, account captures and environment/credential files are excluded. These recovery packages remain local under `.qa-results/phase5/`.

Production publication, current live default-output retesting and live CMS-copy confirmation remain **BLOCKED by the independent-review gate**, not passed. The exact owner's three-file sample remains **BLOCKED_UNCONFIRMED**. Physical-device certification, a fresh full non-image Firefox/WebKit matrix and broad independent-scene market superiority remain **NOT TESTED**.

See [the fourteen-tool default audit](PHASE5-TOOL-DEFAULTS-AUDIT.md) for each tool's policy and the separation between newly tested behavior, dated evidence and pending checks.
