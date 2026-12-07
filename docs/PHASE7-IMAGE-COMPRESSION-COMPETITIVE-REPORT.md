# Phase 7 — measured image compression and format selection

7 December 2026. Starting production/main: `a287fdd53bb23fb6b16b26db6679c269efca7043`. Working branch: `feat/phase7-images-20261207`.

**Engine production verification: PASSED on `1d6ac3cbed44c810045b313002309d23c53b5ee8`. All 63 actual public default outputs match the frozen candidate, and all seven image routes produced independently verified downloads. The competitive objective remains NOT MET: Recommended is 40/51 (78.43%), up from baseline 22/51 (43.14%).** Historical V1–V4 experiments and rejected policies remain below. The subsequent optional-preflight performance improvement is a separate protected review with unchanged worker/codec bytes; its UI/build/release checks must not be confused with the earlier engine release.

## Exact owner sample and file-size accounting

The owner confirmed that the latest approximately 2 MB source and its 300–400 KB competitor output are unavailable. The earlier private similarly named PNGs were not a confirmed original/result pair. They remain excluded from external benchmarks and public evidence. **Exact reproduction: BLOCKED — identified original and comparator output unavailable.** The representative Hubble fixture below is not the owner's image.

No input-byte inflation was reproduced. Source size comes from `File.size`; the queue retains that File, the client posts it directly to the worker, and results/downloads use the actual Blob. ZIP entries use the Blob's bytes. Reduction is calculated from integer byte counts before rounding. Decimal KB/MB means 1,000/1,000,000 bytes; binary KiB/MiB is reserved for 1,024/1,048,576. A 2,140,123-byte file is 2.14 decimal MB and about 2.041 MiB. This is a possible explanation of differing rounded labels, not a diagnosis of the missing owner file.

Two controlled transport regressions verify source→queue→worker equality and output→individual URL→ZIP-entry equality, including long filenames. Their 315,137-byte synthetic worker response proves transport and arithmetic, not that an encoder compressed the owner's image. Separately, all 63 baseline and 126 V1 real browser-worker downloads were independently opened and checked against the actual source/File and output/Blob hashes. See [byte and recovery evidence](evidence/2026-12-07/phase7/byte-and-recovery-audit.json).

## Production baseline and measured causes

The starting engine uses the existing MozJPEG binding for JPEG, UPNG and Oxipng for PNG, and the browser encoder for WebP. Its Recommended quality policy preserves the input format. Format advice does not itself perform a conversion. Source JPEG quantization-table protection, original retention, worker cancellation/reuse and the separate hard Target Size limit already exist and must be preserved.

The new 1,769,956-byte Hubble PNG exposes a real weak case: ordinary baseline output is 1,614,026 bytes, only 8.81% smaller. A real downloaded ImageCompressor PNG is 741,562 bytes. This is a controlled representative reproduction of weak photographic-PNG reduction, not the unidentified owner comparison.

The baseline PNG Recommended guard requires 40 dB composite PSNR and maximum composite error 48. Its 256-color trial produces 727,836 bytes with runtime PSNR 41.1167, maximum error 67 and block-luma SSIM 0.992561. Independent RGB SSIM is 0.986261 and luma MS-SSIM 0.998423. The maximum-error cap rejects this useful candidate despite strong aggregate fidelity; the large lossless fallback wins. The threshold was **48**, not 52.

One other photo demonstrates a deliberate limit: `landscape-photo.png` contains a 524-byte ICC profile named `c2`/`FB`, SHA-256 `61bb24bd075ae1179b562cb484a2737fa63bcf35133a951843db1f1f7c97ce7f`. The header parser classifies it as an unknown profile, so automatic format conversion is blocked. Its 431,278-byte PNG remains comparable to ImageCompressor's 429,598-byte PNG. An explicitly requested WebP 95 trial is 290,670 bytes, but that manual result must not be presented as the default output. Profile protection is not bypassed to improve a byte score.

## Implemented candidate policy

Recommended output selection and Keep original format are distinct. Output format, extension, MIME type, dimensions, actual bytes and reduction remain visible. A converted result keeps the source File available through Download original. Explicit format selection, fixed presets and Target Size do not enter the automatic format search.

The latest local V5 implementation uses measured structure rather than unsupported semantic labels. JPEG ordinarily starts with the existing original-format comparison and checks decoded color detail; a rejected useful trial can receive one full-chroma quality 90 recovery. This replaces V1's coarse fine-detail heuristic, which doubled useful JPEG bytes on the Astronaut/Coffee cases and retained an entire 425,286-byte landscape where the baseline produced 202,148 bytes. Recognized already-efficient JPEG generations retain the existing original/metadata-cleanup protection. A lower first JPEG trial at 75 is bounded to measured low-variation continuous content (flat fraction at least 0.65 and neighbouring RMS at most 15), requires a decoded 8×8 RGB block score of at least 0.945, and falls back to 80 when it does not qualify. It is verified on four portrait derivatives, including the 640-pixel source; Coffee and Chelsea retain the normal setting rather than receiving that lower trial indiscriminately. This runtime block score is not the independent Gaussian RGB SSIM score.

For eligible photographic PNGs, bounded WebP 88/95 trials must meet decoded size, alpha, geometry and quality checks. An opaque source can receive one full-chroma JPEG 96 alternative when WebP does not preserve sufficient detail. Alpha is never flattened to make JPEG possible. Unknown profiles, 16-bit PNG samples and recognized PNG HDR/color-signalling metadata retain their safeguards. Browser decoding is shared between candidate encodes.

Recommended PNG keeps the 40 dB aggregate floor and exact alpha/dimensions. For opaque sources, the wider 96 peak-error allowance is conditional on a measured 8×8 block-luma score of at least 0.985; alpha-bearing sources retain the stricter peak-error limit of 48. Fixed Smart/Maximum and Target keep their independent contracts. An exact existing palette is verified against original decoded samples and protected chunks. V4 only returns early for a proven source palette of at most 32 colors; richer exact palettes remain a lossless baseline while the guarded color-reduction trial is considered. A smaller palette is never called lossless unless original samples actually match. The PNG 32 experiment is not automatically adopted when its paired PSNR fails.

WebP retains its separate encoder policy and can use one bounded detail-recovery trial. V5 also permits one smaller quality-75 trial for measured flat-edge graphics or exceptionally low-variation continuous input. Selection requires independently decoded geometry, exact alpha, at least 2% source-byte savings, PSNR at least 38 dB and RGB block score at least 0.985. A rejected trial retains the previous ordinary path; explicit quality, presets, format conversion and Target Size stay independent. Text and gradient examples improve against the pooled best qualifying reference, but the text example no longer passes the stricter ImageCompressor-only paired PSNR comparison; that trade-off is retained below. Gaussian independent RGB/MS metrics and the runtime block metric are different measurements; they are not substituted for each other. The native browser API does not expose all libwebp method/lossless controls.

## Research and actual competitor collection

[ImageCompressor's guidance](https://imagecompressor.com/how-to) documents a JPEG quality 80 reference and quantization-table analysis, plus PNG palette optimization. Those are provider descriptions, not proof of universal quality. Actual downloaded files determine the comparisons here. [jSquash's JPEG source/options](https://github.com/jamsinclair/jSquash/tree/main/packages/jpeg) and [MozJPEG](https://github.com/mozilla/mozjpeg) inform the existing codec path; [Google's WebP API](https://developers.google.com/speed/webp/docs/api) distinguishes controls that a full libwebp binding can expose from the narrower browser Canvas API.

Fresh hosted observations cover ImageCompressor 63 outputs, TinyPNG 20 generated inputs with automatic conversion unchecked, iLoveIMG 20 supported inputs, and Squoosh 2 observed MozJPEG 75 outputs with Resize/Reduce palette unchecked. **105 provider records are not 105 independent images.** Squoosh's opaque-PNG→JPEG output belongs in the best-output track, not same-format PNG comparisons. Unexposed provider settings remain unknown. Squoosh's [public implementation](https://github.com/GoogleChromeLabs/squoosh) and [Tinify's documentation](https://tinypng.com/developers/reference) are research references; neither establishes the undisclosed settings of a particular hosted download.

All actual output bytes, hashes, decoded formats, dimensions, alpha and quality measurements are retained in the [provider summary](evidence/2026-12-07/phase7/provider-output-summary.json). ImageCompressor and TinyPNG change alpha on the soft-alpha fixture and reduce the 16-bit fixture's sample precision. Those outputs are not qualifying references when exact alpha/precision is required. iLoveIMG retains the measured 16-bit samples. No private owner image was uploaded.

## Corpus and independent quality method

The immutable corpus contains 63 unique input files/hashes. The 33 retained fixtures include resolution, quality and format derivatives of two photographic scenes. Another 18 photo files derive from six additional independently licensed scenes; 12 additional generated scenes cover text, tables, gradients, icons, alpha and dense detail/noise. There are **eight independent photographic scenes**, not 63. The [compact corpus manifest](evidence/2026-12-07/phase7/corpus-manifest.json), [provenance](evidence/2026-12-07/phase7/corpus-provenance.json) and [licensing notes](evidence/2026-12-07/phase7/README.md) retain input identities and attribution. A fresh generator replay matches every canonical fixture byte and manifest.

Independent native decoding normalizes orientation and interprets profiles before measuring Gaussian RGB SSIM, encoded-luma MS-SSIM and PSNR on black/white alpha composites. Exact alpha and full-depth raw sample equality are separate assertions. The declared MS-SSIM implementation retains the earlier independent per-scale calibration; it is not labeled Butteraugli or SSIMULACRA 2. SSIMULACRA 2 was not available/run here. A supplementary older Butteraugli research build is reported separately below and does not replace these fixed acceptance metrics.

Before candidate selection, the paired screen was fixed: same original and oriented dimensions; exact required alpha/precision; photo RGB SSIM ≥ 0.90 and luma MS-SSIM ≥ 0.985; candidate RGB gap no more than 0.01, MS gap no more than 0.005 and PSNR gap no more than 1.5 dB below the reference on both composites. A lossless reference's infinite PSNR is not silently replaced with a convenient finite value. Byte eligibility requires the qualifying reference to save at least 20%; the objective is at most 110% of the smallest qualifying reference for at least 80% of eligible cases. The same-format and recommended-format tracks remain separate. Visual inspection is an additional gate.

## Baseline and rejected V1 acceptance results

| Measured checkpoint | ImageCompressor-only screen | All-provider screen | Disposition |
|---|---:|---:|---|
| Production baseline, Track A same format | separately retained |22/51,43.14% | Starting point |
| Production baseline, Track B best-output comparison | separately retained |22/51,43.14% | Independently recalculated from old default files |
| V1, Keep original format |34/50,68% |21/51,41.18% | Rejected for further work |
| V1, Recommended |40/50,80% |26/51,50.98% | Overall target **not met** |
| V2, Recommended |42/50,84% |33/51,64.71% | Further calibration; not release acceptance |
| V2, Keep original format |37/50,74% |28/51,54.90% | Overall target **not met** |
| V3, Recommended |40/50,80% |38/51,74.51% | Policy review; not release acceptance |
| V3, Keep original format |35/50,70% |32/51,62.75% | Overall target **not met** |
| V4, Recommended |41/50,82% |37/51,72.55% | Exact local outputs verified; overall target **not met** |
| V4, Keep original format |36/50,72% |31/51,60.78% | Exact local outputs verified; overall target **not met** |
| V5, Recommended |40/50,80% |40/51,78.43% | Both actual tracks verified; overall target **not met** |
| V5, Keep original format |35/50,70% |34/51,66.67% | Exact source and actual downloads verified; overall target **not met** |

The old production default preserves format. Its 63 actual source-bound default outputs were evaluated separately against same-format Track A and best-output Track B references; both happen to score 22/51. The V4 Recommended 37/51 comparison therefore improves the same Track B screen from 43.14% to 72.55%, rather than mixing an old same-format denominator with a new best-format denominator. It still misses the 80% objective.

The V1 all-provider failure is not hidden by quoting its ImageCompressor-only 80%. The [baseline/V1 summary and exception lists](evidence/2026-12-07/phase7/baseline-v1-summary.json) preserve every eligible failure. V1's JPEG heuristic and camera's early exact-palette return were actual policy regressions corrected before further evaluation. [V2 actual output results](evidence/2026-12-07/phase7/candidate-v2-results.json) independently verify both 63-file downloads, dimensions and alpha. Its all-provider objective still fails. Later source changes require their own exact output and source verification; V1/V2 results cannot stand in for them.

All 63 baseline and both V1 tracks independently preserve dimensions and alpha without returning a larger ordinary result. Byte-identical source/output pairs may reuse previously measured pixel metrics only after both hashes match; each newly downloaded file is still independently opened for integrity/format/dimensions. Reuse is explicit in the ledgers. New timings always come from the new worker receipt, never an old result.

## V3 committed-source checkpoint

The next frozen implementation is committed as `82bb4823052c7a98f2c4ad555b9cfeadb851a705`. Independent source readback matches all 21 snapshot files, all five worker modules against that Git commit, and unchanged codec bytes against the production baseline. This binds the implementation to its [actual source proof](evidence/2026-12-07/phase7/candidate-v3-source-proof.json); it is not a production release claim.

All 63 actual V3 Recommended and 63 same-format downloads independently pass source/File/Blob/download identity, format, original dimensions and exact alpha checks. Recommended scores 40/50 (80%) against ImageCompressor and 38/51 (74.51%) against all providers. Same-format scores 35/50 (70%) and 32/51 (62.75%) respectively. **Neither all-provider track meets the 80% objective.** Pixel metrics reuse 61 Recommended and 63 same-format exact source/output hash pairs; every actual downloaded entry was independently opened, and each timing comes from its new receipt. Remaining cases and precise metrics are in [V3 results](evidence/2026-12-07/phase7/candidate-v3-results.json). The global 16-color PNG policy also introduces paired-quality regressions on some inputs. V3 is not accepted for release while that review remains unresolved. Narrower competitor success must not be substituted for the full-provider result.

Five native V3 plates use the actual default downloads: three portrait derivatives, JPEG fine-text→WebP, and the profiled flat PNG 16 result. The three portrait files share one source scene. The [V3 visual manifest](evidence/2026-12-07/phase7/candidate-v3-visual-comparison-manifest.json) preserves input/output hashes and crop coordinates. Each column is ICC-interpreted to sRGB and EXIF-oriented; native crops are unscaled. Earlier V2/calibration plates were regenerated with the same explicit profile interpretation; independently measured quality values already used that interpretation and are unchanged. These are output comparisons, not hosted UI screenshots or manufactured human approvals.

## V4 safer final-candidate checkpoint

V4 source `dc87e7d4ffe90a14e95a98eaee48552d81d9136c` reverts the global PNG 16 choice. Opaque flat/edge graphics start at 64 colors; other opaque PNGs start at 192, and alpha-bearing PNGs start at 256. A rejected candidate can recover to 256, subject to decoded error/block guards. Smaller explicit palettes remain failed or limited experiments. The independently verified 21-file snapshot, five Git-source modules and unchanged codec payloads are bound in [V4 source proof](evidence/2026-12-07/phase7/candidate-v4-source-proof.json).

The actual V4 Recommended and Keep original format ZIPs each contain 63 valid outputs. File/Blob/download hashes and bytes, original dimensions, exact alpha and no-enlargement checks pass. All 63 pixel metric pairs in each track exactly match already-measured input/output hashes; every newly downloaded output was independently opened, and each timing comes from the new receipt. The screen is **41/50 (82%) against ImageCompressor, 37/51 (72.55%) against all providers**. The full-provider 80% objective is **NOT MET**. [V4 cases and exceptions](evidence/2026-12-07/phase7/candidate-v4-results.json) retain the unsuccessful cases rather than excluding hard inputs. Same-format independently scores 36/50 (72%) against ImageCompressor and 31/51 (60.78%) against all providers. Its eligible JPEG/PNG/WebP subgroups are 12/15, 11/24 and 8/12; its photographic category is 22/27. Exact hosted/production verification remains a separate gate at this checkpoint.

Additional context, grouped by original input rather than changed output format: eligible JPEG cases pass 13/15, PNG 16/24 and WebP 8/12. The photographic-category subset passes 24/27, but contains derivatives of eight scenes and does not replace the 51-case objective. Remaining exceptions include screenshots relative to iLoveIMG, protected-profile photographic PNG, small portraits, logos, dense noise and one WebP rocket case narrowly above the byte threshold. A lossless comparator remains a strict quality reference; the generated-12 candidate still fails paired PSNR even though its ordinary display metrics are high.

Five [V4 native comparison plates](evidence/2026-12-07/phase7/candidate-v4-visual-comparison-manifest.json) use actual default downloads, including the reverted profiled-sRGB PNG 64. V3 PNG 16 plates remain historical rejected-candidate evidence. These plates support visual inspection; they do not manufacture an independent human approval.

## V5 final frozen-engine measurement

V5 source `0273908aee44ca0190d673c648ffc34b02a67791` contains the bounded smaller JPEG/WebP refinements. Independent readback verifies all 21 snapshot files, all five worker modules against that exact commit and unchanged codec payloads against the production baseline. [V5 source proof](evidence/2026-12-07/phase7/candidate-v5-source-proof.json) is source evidence, not a hosted or production release claim.

Both fresh V5 browser-worker ZIPs contain 63 outputs with zero processing errors. Native opening, original File identity before/after, output Blob/download bytes and hashes, original oriented dimensions, exact alpha and no-enlargement checks pass for all 126. All pixel-metric pairs match already measured source/output hash pairs, including the three new outputs that match explicit calibration downloads. This reuse is explicit; fresh timing comes from each new receipt, and every actual final output was independently opened. [V5 cases, exceptions and download hashes](evidence/2026-12-07/phase7/candidate-v5-results.json) retain the complete results.

Recommended passes **40/51 (78.43%)** against the smallest qualifying measured outputs across all providers, compared with the baseline's **22/51 (43.14%)** and V4's **37/51 (72.55%)**. The declared 80% objective remains **NOT MET**; 78.43% is not rounded up to 80%. The ImageCompressor-only score is 40/50 (80%). Keep original format independently scores 34/51 (66.67%) across all providers and 35/50 (70%) against ImageCompressor. These tracks and denominators remain separate.

| Actual output changed from V4 | V4 bytes | V5 bytes | Best qualifying measured reference | Paired screen |
|---|---:|---:|---|---|
| 640-pixel portrait JPEG |49,731 |36,543 |iLoveIMG,38,962 bytes | Passed |
| WebP text interface |61,984 |53,646 |TinyPNG,51,410 bytes | Passed |
| WebP gradient |14,462 |12,408 |TinyPNG,11,734 bytes | Passed |

Four [V5 native plates](evidence/2026-12-07/phase7/candidate-v5-visual-comparison-manifest.json) show the actual final downloads: text, gradient, and two unscaled detail crops of the same small portrait. Colour profiles are interpreted before comparison.

Those are the only three changed output hashes in each track. The text WebP remains readable under native visual inspection, but its PSNR of 41.566 dB trails ImageCompressor's 43.209 dB by 1.643 dB, beyond the fixed 1.5 dB paired allowance. It therefore fails the ImageCompressor-only quality comparison, even though it passes against the smaller qualifying TinyPNG output. This explains why the narrower ImageCompressor-only count falls from 41 to 40 while the pooled count improves. Mild lossy gradient banding remains visible; the numerical screen does not mean invisible changes.

Grouped by original input, V5 Recommended passes JPEG 14/15, PNG 16/24 and WebP 10/12. Its photographic-category subset passes 25/27, but those files include derivatives of eight scenes and do not replace the full 51-case objective. Keep original format passes JPEG 13/15, PNG 11/24 and WebP 10/12, with photographic-category 23/27. Difficult graphics, protected-profile photographic PNG, noise and the narrow WebP rocket byte miss remain in the exception ledger.

The existing JPEG binding supports symmetric 4:4:4/4:2:0 sampling, not a direct 4:2:2 option. Actual ImageCompressor JPEG outputs use 4:2:2 in inspected cases, while both use the same MozJPEG quantization-table family. No invalid sampling value, unverified codec rebuild or arbitrary quality reduction was introduced to force a byte target. The separate generated-profile removal experiment remains excluded because four native colour-managed gradient comparisons changed by one code value; browser equivalence was not established.

## Selected photographic PNG result

| Hubble PNG comparison | Bytes | RGB SSIM | Luma MS-SSIM | PSNR dB | Paired quality |
|---|---:|---:|---:|---:|---|
| Original |1,769,956 |1 |1 |infinite | Reference source |
| Previous default PNG |1,614,026 |1 |1 |infinite | Valid but weak reduction |
| ImageCompressor PNG |741,562 |0.981595 |0.999262 |39.322 | Qualifying comparator |
| V4 Keep original format PNG, 192 colors |674,812 |0.983132 |0.997979 |40.345 | **Passed** |
| WebP 95 trial |378,454 |0.950137 |0.998169 |36.503 | **Failed** |
| Full-chroma JPEG 95 trial |461,156 |0.970510 |0.997851 |41.547 | **Failed** RGB gap |
| Full-chroma JPEG 96 trial/selected candidate |537,479 |0.989432 |0.999281 |45.732 | **Passed** |
| Full-chroma JPEG 97 trial |565,675 |0.994555 |0.999595 |48.823 | Passed; larger |

The actual same-format PNG is 674,812 bytes, preserving the PNG format and original dimensions with a qualified 192-color lossy palette. It is smaller than ImageCompressor's 741,562-byte PNG under the fixed quality screen. The 537,479-byte Recommended JPEG result saves about 69.63% from the actual original and is about 27.52% smaller than this qualifying comparator, at stronger measured fidelity. The Recommended result's format change is PNG→JPEG and must be displayed. This does not establish a 300–400 KB result for the unavailable owner image. Choosing 378 KB merely to match that range would fail the frozen quality screen.

The Hubble WebP-source 80 result narrowly missed the 0.90 RGB floor. Explicit 81/82 trials pass: 143,702/0.903289/0.988688/35.952 dB and 147,578/0.908580/0.989483/36.267 dB respectively. Quality 85 is unnecessarily larger at 176,964 bytes. Actual V2/V3/V4 default output is the verified 147,578-byte quality-82 rescue; the independent trial alone did not certify that policy implementation.

## Experiments rejected or not adopted

The [calibration summary](evidence/2026-12-07/phase7/calibration-summary.json) retains actual bytes, hashes and quality for JPEG 70–90, WebP 80–100, full-chroma JPEG 90–98, and PNG palette 256/192/128/96/64/32 trials. These are explicit configurations, not ordinary-default acceptance records. Hubble PNG 64, rocket PNG 64, several 32-color fine-text results and low-quality photographic WebP trials fail their applicable screens. Small bytes alone do not count as success.

Native WebP 100 was independently checked on ten graphics. It is substantially larger than useful PNG output for several screenshots/logos. Seven decoded RGBA pairs are exact; three differ, including alpha-edge RGB and one-level gradient changes. A numeric 100 setting is not treated as a mathematical lossless guarantee.

Nine QA-only native Pillow AVIF/WebP encodes across three scenes show mixed size/quality outcomes. Numeric quality settings are not equivalent across encoders. Native encode/decode observations do not establish browser WASM startup, payload cost, physical mobile memory or animation support. AVIF is not integrated in this candidate; the experiment does not rule out a future AVIF improvement.

A separate MIT-licensed `image-q@4.0.0` WuQuant probe produced ten real PNG outputs. None met both the available-provider byte and paired-quality criteria. Some smaller outputs lost PSNR despite high SSIM. Native observations took 2.7–6.4 seconds and sampled 468–749 MiB RSS at case boundaries, not peak memory. Those are not browser/mobile timings. No application dependency or runtime integration was added. The original import/environment failure and all failed comparisons remain recorded. See [rejected experiments](evidence/2026-12-07/phase7/rejected-experiments.json).

Additional explicit trials remain distinct from implementation acceptance. JPEG 75 passes the paired screen for five of seven tested smooth/photo inputs, but fails the Coffee absolute RGB floor and Chelsea relative-quality check. It must not be applied indiscriminately. A fine-text JPEG→WebP 88 result is 74,978 bytes and passes the paired screen; its 95 result is larger. Dense-noise WebP trials lose substantial color fidelity and are rejected. PNG 16 passes the profiled-sRGB comparison at 13,625 bytes, while generated fine-text 16 trials fail paired PSNR. The 32/16 trial outcomes do not authorize weakening the fixed screen. V3's broad 16-color change was rejected after actual corpus regressions, and V4 restored the 64-color path. A final bounded RGBQuant probe using at most 32,768 sampled pixels produced 12 QA-only outputs in 215–1,073 ms native observations, with sampled RSS 130–167 MiB. It did not demonstrate incremental pooled wins over the retained UPNG path; its two 16-color candidates fail the existing runtime guards. No new application codec dependency was introduced.

## Supplementary perceptual cross-check

A standalone official Ubuntu Butteraugli package (`0~20190319-1`, upstream 2019) was downloaded and hash-verified into the QA folder without system or application installation. Its [upstream research guidance](https://github.com/google/butteraugli) describes an estimated psychovisual difference and limits its strongest calibration to small distortions around high JPEG qualities. It is an additional signal, not a newly invented acceptance threshold or a replacement for native visual inspection. Source and output are independently ICC-interpreted to sRGB, EXIF-oriented and compared at unchanged geometry. Derived PNGs are used only for this metric, never for output byte comparisons.

Nine selected fixture files produce 24 provider/candidate observations; three portrait derivatives and the two Hubble formats are repeated scenes. The [supplementary actual-file records](evidence/2026-12-07/phase7/supplementary-butteraugli.json) retain failures as well as favorable results. Lower is better: the selected Hubble PNG→JPEG 96 scores 1.170 versus ImageCompressor PNG 4.248, while the smaller portrait JPEG 75 scores 4.973 versus ImageCompressor 3.442 and iLoveIMG 4.646. The large portrait similarly scores 4.335 versus ImageCompressor 3.173. These portrait outputs meet the frozen RGB/MS/PSNR screen but show a larger difference under this additional research metric. That trade-off must remain visible during native visual review; smaller bytes alone do not certify equivalent subjective quality. Exact source/output hash reuse is explicitly recorded, and metric-runtime observations are not encoder timings. No SSIMULACRA 2 result is claimed.

## Visual review, speed and limits

Four hash-bound comparison plates contain labelled overviews and unscaled 360×260 detail crops: landscape PNG/source/explicit WebP 95; Hubble source/comparator/JPEG 96; screenshot source/comparator/PNG 64; and soft-alpha outputs on black/white. Their [render manifest](evidence/2026-12-07/phase7/visual-comparison-manifest.json) records exact contributing files and crop coordinates. Some plates deliberately contain calibration trials or the production baseline; they are not represented as screenshots of the final hosted application. Agent inspection of the native Hubble JPEG 96/98 plates found detail close to the source; ordinary lossy differences remain. During final release review, native visual inspection found the portrait 75 outputs comparable to iLoveIMG, slightly coarser than ImageCompressor/source, without judging the trade-off unacceptable. Text WebP 88 looked cleaner than both JPEG references; Hubble JPEG 96 was close to the source; Hubble WebP 82 remained softer but similar to its qualifying reference. These observations are separate from the fixed numerical screen and do not erase the supplementary Butteraugli differences. Hosted interaction and production identity verification remain separate gates.

Worker measurements include initialization, decoding, analysis, encoding, verification and result delivery. The corpus uses new workers per request with changing cache state and shared host load. Baseline Hubble PNG observed 7103 ms; the first source-bound converted candidate observed 3381 ms. These are single observations under different workload conditions, not a controlled speed guarantee or a median. Explicit palette probes separate decode, encode and runtime verification. No reliable p95, cross-provider processing-speed ranking, physical-device memory improvement or universal two-second claim is made.

The V4 retained-worker [download and timing observations](evidence/2026-12-07/phase7/candidate-v4-warm-worker-observations.json) contain 12 verified downloads: four fixtures, one new worker and two later sequential jobs each. Every output hash matches the V4 63-file quality ledger. These timings retain their original source identity and are not relabelled as a new V5 warm-run benchmark. A concurrent production-site build contended for the same host, and the HTTP cache may already have been warm. These are descriptive n=3 observations, not quiet-machine benchmarking.

| Fixture | New-worker job, ms | Retained job 2, ms | Retained job 3, ms | Median of these 3, ms |
|---|---:|---:|---:|---:|
| Portrait JPEG |1,609.1 |1,039.5 |1,420.0 |1,420.0 |
| Profiled-sRGB PNG |2,124.2 |1,364.4 |1,505.6 |1,505.6 |
| Hubble PNG |2,706.4 |2,764.9 |2,699.1 |2,706.4 |
| Hubble WebP |1,696.5 |991.4 |729.5 |991.4 |

The first-message delay is a bootstrap/dispatch proxy, not isolated encoder startup. Stage intervals include browser decode, loading, encode and verification work; they do not independently isolate each cost. No p95 or competitor speed ranking is inferred from these observations.

The exact owner sample remains unavailable. The photographic population has eight scenes. Unknown profiles can prevent automatic format conversion. Stronger PNG optimization can take seconds. New AVIF, SSIMULACRA 2, physical mobile testing and a broad real-device/browser certification are not claimed. The all-provider objective has not passed at this checkpoint.

## Recovery and release gate

The baseline bundle `baseline-a287fdd.bundle` has SHA-256 `e30612dcc66bc5562483a9106fcb1307937373de4e607465f6834d09474abe40`; independent mirror restoration, 113 exact refs and full object verification pass. Previous archives, private owner material, authoring content and publishing-state branches remain preserved. [Source bindings](evidence/2026-12-07/phase7/source-bindings.json) distinguish the starting commit, earlier uncommitted snapshots and exact committed V3/V4/V5 worker modules.

| Gate | Status at this documentation checkpoint |
|---|---|
| Exact owner 2 MB reproduction | BLOCKED — fixture pair unavailable |
| Source/Blob/ZIP byte accounting | Audited and controlled regressions pass; real corpus downloads separately verified |
| Baseline and V1 actual outputs | Verified; V1 competitive failures retained |
| V3 implementation | Rejected global PNG 16 policy; historical evidence preserved |
| V4 implementation | Both 63-output tracks verified; exact hosted/production gates pending |
| V4 all-provider 80% objective | NOT MET: Recommended 37/51; same-format 31/51 |
| V5 implementation | Both fresh 63-output tracks and exact worker source independently verified |
| V5 all-provider 80% objective | NOT MET: Recommended 40/51 (78.43%); same-format 34/51 (66.67%) |
| Full local source/build/Target/route/UI gates | Engine release:2,141 tests / 107 files, lint/types/CMS/build/export/package pass; actual Target/preset/route/UI proof below |
| Protected GitHub PR / CI / Cloudflare preview | PR 22 normally merged; exacta225b21 CI 47819195703 and preview 7df77a2f passed |
| Actual production release identity and downloads | Engine release 1d6ac3c: CI 47820164433, Cloudflare 3842ddd3, public marker/five worker hashes/63 default outputs/all 7 image routes PASS |

No external user-file processing endpoint, filename/content analytics or RUM change is introduced. Normal application publication must retain the existing protected PR/strict CI process, expected-head safeguard, Cloudflare security and exact public release/output verification. Any changed implementation invalidates earlier exact-source acceptance until the relevant checks are repeated. The final main/CI/Cloudflare/public source, actual downloads, remaining exceptions and rollback identity must be appended before release success is reported.

## Final candidate technical and interaction checkpoint — 7 December 2026

Engine source `0273908aee44ca0190d673c648ffc34b02a67791` passed [GitHub CI 47817103140](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47817103140) and Cloudflare protected preview `069ddf56-bc9d-4b1a-9441-f74741a76355`. This is preview evidence only; production remains at the baseline in this checkpoint. The preview does not expose the packaged production `release.json`; its source identity comes from the exact-head provider check, not that missing preview marker.

All seven local compiled image routes produced real default downloads, including mixed ZIP results and a 12-frame GIF whose dimensions, frame delays, loop count and alpha independently passed. An explicit PNG Target Size request of 100,001 bytes yielded a valid 84,475-byte PNG at 1,000×872 with source alpha unchanged. This deliberately stronger color reduction is not presented as a default-quality result. Keep original format separately produced the verified 674,812-byte Hubble PNG. Cancellation retained its original and Retry produced the checked Recommended result. Corrupt and 50 MiB+1-byte inputs were rejected with explicit messages.

Responsive checks now record actual `innerWidth` and document widths on each of the seven populated routes at 320, 768 and 1440 CSS pixels. The earlier matrix had silently stayed at desktop dimensions and is retained as invalid evidence rather than counted. At an independently observed 390×844 viewport, Compare was 374×828 with 1,083 pixels of content: PageDown scrolled it to 257, Escape closed it, and focus returned to its Compare button. Physical touch scrolling is NOT TESTED because the available touch dispatch was unsupported. Safari, Firefox and physical mobile performance are not certified.

The final numerical review remains **40/51, below the 80% objective**. Native visual review accepted the modest portrait grain and WebP gradient banding trade-offs as comparable to their qualifying captured competitors. This permits a useful measured improvement, not a claim that every quality/size goal has passed. Remaining fine-detail and PNG exceptions stay in the numerical ledger. No default was lowered solely to force the requested percentage.

Local resource-contention timeouts and restricted child-Git failures are retained in QA logs. The same unchanged archive and native Tina cases passed isolated reruns; no unrelated CMS test assertion or timeout was weakened. Final local build/full-source results and actual production downloads must still be appended as a separate release receipt.

## Actual public release and independently decoded downloads

[PR 22](https://github.com/abdulhameed-developer/filecompresser/pull/22) merged normally at 12:26:50UTC on 7 December 2026, producing main `1d6ac3cbed44c810045b313002309d23c53b5ee8` with parents `a287fdd` and `a225b21`. All five feature commits are ancestors and its tree matches the reviewed head. No administrator bypass or protection change was used. Required exact-head CI 47819195703 and protected preview 7df77a2f-d414-4fbb-b11a-0a815b1e3def passed before merge.

Main [CI 47820164433](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47820164433) passed. Cloudflare production `3842ddd3-2c1a-484f-a4fd-6476e8b8aec8` published at 12:36:43UTC. Independent normal-HTTPS and built-in-browser `/release.json` reads returned exact main 1d6ac3c. All five public worker modules match frozen Current5 byte-for-byte and retain revalidation cache headers. See [production source identity](evidence/2026-12-07/phase7/production-release-identity.json).

The public Image Compressor then processed all 63 original corpus inputs in one untouched-default batch. The actual ZIP was downloaded, safely extracted and every entry independently decoded: all 63 match the approved candidate's exact bytes and SHA-256, retain oriented dimensions and checked alpha, preserve the 16-bit fixture samples, and avoid enlargement. An already-optimized JPEG remains exactly its original409,170bytes. Thus the published Recommended corpus has the same 40/51 competitive result, including the same exceptions; this is actual live output proof, not an inference solely from a successful build.

Dedicated public `/compress`, `/jpg-compressor`, `/jpeg-compressor`, `/png-compressor`, `/webp-compressor` and `/gif-compressor` workflows also produced actual downloads. Across ten download artifacts there are 78 output files, including the full 63-file batch, repeated checks and byte-exact original downloads; this is not 78 unique fixtures or78 successful re-encodes. Native format, file integrity, dimensions, alpha, ZIP safety and exact expected output hashes pass. GIF preserves all 12 frames, each delay, loop 2 and exact alpha at 160×96 while reducing 72,775 to 67,354 bytes. [Independent production results](evidence/2026-12-07/phase7/production-independent.json) contain the complete mapping.

| Public operation | Actual source → output bytes | Verified outcome |
|---|---:|---|
| Default portrait JPEG |1,097,638→144,941 | JPEG,86.8% smaller; dimensions retained |
| Default photographic PNG |1,769,956→537,479 | Explicit PNG→JPG result,69.6% smaller; opaque, dimensions retained |
| Default WebP text fixture |110,342→53,646 | WebP,51.4% smaller; exact candidate hash |
| Public JPEG Target Size |1,097,638→99,684 | Within100,001-byte maximum; original dimensions/format |
| Original download after PNG conversion |1,769,956→1,769,956 | Exact original SHA-256, not the converted JPEG |

The public details panel observed 940 ms for the WebP text fixture and 3.40 s for the Hubble PNG conversion. These are individual on-device processing observations, not cross-provider timings, cold/warm medians or a universal speed guarantee. Physical-device, Safari/Firefox and touch certification remain untested. The exact owner 2 MB source and competitor output remain unavailable.

## Additional batch-start bottleneck and narrow follow-up

The63-file public exercise exposed unnecessary work before Compress: the closed Settings dialog sequentially decoded each PNG/WebP to populate format choices, then the processing worker decoded it again. No precise before/after duration is claimed from the interrupted automation observations. Source inspection confirms that this optional alpha preflight blocked the primary action despite the worker independently enforcing alpha, format, dimensions and output integrity.

The follow-up at `a1588ba25482397be2bf918537c346e27b97a875` defers full alpha probes until Settings is opened or an explicit JPG choice requires them. Selection-specific cached checks, cancellation and transparent-to-JPG safeguards remain. Header-only source geometry is read separately without inventing alpha information or blocking compression. No image-worker module, encoder parameter, Target Size enforcement or file-byte contract changes.158 focused regressions, full type checking and lint pass, including a 63-file mixed-format test that keeps optional geometry pending while the primary operation remains usable and starts no alpha-probe workers. The follow-up must pass its own complete CI, compiled-browser and production gates through the normal PR workflow; earlier1d6identity is not assigned to a changed UI.

## Recovery and retained limitations

The final reviewed-source bundle `candidate-a225b21.bundle` is 23,495,627 bytes, SHA-256 `9ac0f8742e96d6c1bf729a536b8c6220a262336b8c67151cf0fb2305cf44d63e`; an independent mirror restore and full object check pass. It preserves the reviewed application tree and full prior history, while the later merge object is separately identified above. The baseline bundle/recovery refs remain intact.

`benchmark-current5-verified.tar` is 117,934,080 bytes, SHA-256 `799142286fe47b44c5abbbeaa88a45b4aa7a871051d39a9d444af001554db049`. Its independent safe extraction verifies 334 payload files plus manifest, all 63 source hashes, downloaded candidate/provider files, quality evidence and native plates. The original QA workspace remains intact; private owner files are excluded. [Archive proof](evidence/2026-12-07/phase7/benchmark-archive-verification.json) and [source/history recovery proof](evidence/2026-12-07/phase7/release-recovery-and-merge-verification.json) record exact boundaries. Previous production a287fdd / Cloudflare72fda0d0-2094-46e5-9a79-04350be89132 remains the rollback identity.

Remaining limitations: the 80% pooled byte/quality objective is not met; eight independent photographic scenes do not certify every image category; unknown profiles and high precision deliberately restrict conversion; some PNGs remain slower or materially larger than competitors; low-quality outputs were rejected rather than forced to a byte target. AVIF, SSIMULACRA2, physical mobile memory/performance and cross-browser certification are not implemented or claimed. Current tests cannot establish perfection or universal superiority. The raw dependency audit retains its documented verified Zod-backport disposition and framework deprecation warning; zero production advisories is not a claim that every development advisory is absent.
