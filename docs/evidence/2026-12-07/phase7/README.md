# Phase 7 sanitized benchmark evidence

These JSON records contain only generated/licensed fixture identities, actual downloaded output identities, measured quality and bounded status. Private owner images, local account captures, credentials, binary benchmark ZIPs and source/output image payloads are not committed here. Full real files and ZIPs remain in the local recovery/evidence package.

`corpus-manifest.json` is a compact view of the 63-file canonical corpus. The raw canonical manifest SHA is recorded separately because compacting metadata changes JSON bytes. All 63 input hashes are unique. The first 33 include derivatives of two photographic scenes; six additional scenes produce 18 encodings, plus 12 generated scenes. File count must not be represented as independent-subject count.

## Rights and provenance

| Sources | Rights and credit |
|---|---|
| Generated UI, tables, icons, gradients, alpha, texture/noise | CC0-1.0 own benchmark fixtures |
| Barack Obama portrait | Public domain US federal employee official photograph; Pete Souza/White House; [source](https://commons.wikimedia.org/wiki/File:President_Barack_Obama.jpg) |
| Fronalpstock landscape and its derivatives | CC-BY-SA-3.0; Hannes Röst; [source](https://commons.wikimedia.org/wiki/File:Fronalpstock_big.jpg); [license](https://creativecommons.org/licenses/by-sa/3.0/) |
| Astronaut Eileen Collins | NASA public-domain source distributed by scikit-image |
| Coffee | CC0-1.0; Rachel Michetti/Pikolo Espresso Bar |
| Camera | CC0-1.0; Lav Varshney |
| Chelsea the cat | CC0-1.0; Stefan van der Walt |
| DSCOVR rocket | SpaceX Photos public-domain release |
| Hubble eXtreme Deep Field | NASA public-domain source |

The six new source rights are documented in the [official scikit-image data reference](https://scikit-image.org/docs/stable/api/skimage.data.html). Source-array, environment, generator and font hashes are recorded in `corpus-provenance.json`. Existing derivative attribution is preserved per fixture. No original fixture was resized during processing; fixture-generation variants are explicitly labelled as such.

## Interpreting the records

- `provider-output-summary.json`: 105 actual hosted downloads; unexposed settings/timings remain unknown. PNG→JPEG belongs only in the recommended-format track.
- `baseline-v1-summary.json`: actual baseline/V1 outputs and failures. V1's ImageCompressor-only 80% does not satisfy the all-provider objective.
- `candidate-v3-results.json` and `candidate-v3-source-proof.json`: actual committed V3 Recommended and same-format outputs and visible remaining failures, not production success.
- `candidate-v4-results.json` and `candidate-v4-source-proof.json`: safer final candidate after reverting global PNG 16; actual downloads and remaining all-provider failures, not production evidence.
- `candidate-v4-warm-worker-observations.json`: 12 verified downloads across four fixtures; one new worker plus two retained jobs, with contention/caching limits and no p95 claim.
- `supplementary-butteraugli.json`: older research metric on hash-bound real outputs, with favorable and unfavorable signals; does not change fixed thresholds or certify subjective equivalence.
- `calibration-summary.json`: explicit trial configurations; these are not population acceptance or final default results.
- `rejected-experiments.json`: native-only AVIF and WuQuant limits, including failed quality/performance observations.
- `byte-and-recovery-audit.json`: distinguishes controlled transport tests from actual codec downloads and records the independently restored source bundle.
- `source-bindings.json`: candidate module hashes; a starting main SHA is not proof that modified code was already published.
- `candidate-v2-status.json` and `candidate-v2-results.json`: actual V2 local corpus results and visible failures, not production success.
- `visual-comparison-manifest.json`: actual-file hashes and native crop coordinates. Rendered calibration plates are retained locally; final hosted/native review is a separate gate.

Independent Gaussian RGB SSIM, calibrated luma MS-SSIM and PSNR are distinct from the runtime 8×8 block metric. Exact alpha, dimensions and 16-bit samples are checked separately. Byte-identical source/output hash pairs may reuse the same pixel measurements, explicitly flagged; actual new downloaded files are still independently opened and verified. No old timing or old CI run is silently reused for changed source.

The main report preserves fixed quality thresholds and all-provider failures. Source and release status can change after this checkpoint; read its final release section before treating any candidate as live.

V5 additions: `candidate-v5-results.json` contains both fresh 63-output tracks, exact download hashes and all measured exceptions; `candidate-v5-source-proof.json` binds 21 files/five worker modules to0273908; `candidate-v5-visual-comparison-manifest.json` binds four actual-output native plates. The pooled Recommended screen is40/51 (78.43%), below the 80% objective. `competitor-source-parity-final.json` cross-checks all105 provider source identities. Local Target Size and390×844 Compare receipts remain explicitly local, separately from hosted/production gates. The earlier incorrectly sized responsive matrix remains a documented failure, not mobile/tablet proof.

## Actual production and recovery receipts

`production-release-identity.json` binds main 1d6ac3c to CI 47820164433, Cloudflare 3842ddd3 and the public release/five exact worker hashes. `production-independent.json` records all 63 real default outputs, all 7 image routes, Target/original/GIF checks, and distinguishes78 output files from78 unique encodes. Preset/viewport receipts retain their local scope; old invalid responsive evidence stays visible. `benchmark-archive-verification.json` and `release-recovery-and-merge-verification.json` describe independently restored source/evidence recovery. The separate lazy-preflight UI follow-up needs its own source/build/hosting gates; it does not alter frozen image-worker bytes.
