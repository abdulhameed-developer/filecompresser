# Recommended WebP texture correction — 2 December 2026

The exact-source binding identifies commit `50b8756b15f89b60b2b9fedcd027860f239cb4b9` for the measured worker snapshot. The raw receipt preserves that the measurement preceded that commit. These are local direct-worker measurements and comparison images, not a production-release certificate.

## Evidence

- `benchmark-summary.json`: all 108 provider records and exact independent quality measurements. Prior actual competitor downloads are reused only for identical input hashes; no new competitor upload occurred in this correction.
- `validation-receipt.json`:33 actual outputs, nine freshly measured WebP metric pairs,24 exact-hash JPEG/PNG metric reuses, and actual unchanged advanced/Target output checks.
- `commit-source-binding.json`: independently hashes every one of the five committed worker modules against the measured snapshot, plus the later root visual assessment.
- `native-crop-receipt.json`: original crop geometry, source/output hashes and original pending-inspection state.
- `native-comparisons/landscape-hq-webp-threeway-native.png` and `native-comparisons/landscape-hq-1024-q82-webp-threeway-native.png`: native-pixel original/candidate/competitor crops. Their labels and composition were added for comparison; the image crops were not resized.

## Image attribution

Both comparison images derive from **Fronalpstock, Switzerland**, by **Hannes Röst**, [original](https://commons.wikimedia.org/wiki/File:Fronalpstock_big.jpg), licensed [CC BY-SA3.0](https://creativecommons.org/licenses/by-sa/3.0/). Changes: benchmark resizing/re-encoding of the source, browser compression, native-region cropping, comparison labels and composition. These derived comparison images are distributed under the same CC BY-SA3.0 license. This attribution supplements the per-fixture provenance in the benchmark summary.

Only two photographic source scenes, including portrait variants elsewhere in the corpus, underlie the photo cohort. Metrics and human inspection support these measured cases; they do not establish universal market superiority. The exact owner's three-file comparison remains unidentified. PNG latency, physical-device limits and lack of fresh final-source controlled timing remain disclosed in the main report.
