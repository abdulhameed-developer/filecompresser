# HTML parser security maintenance — December 22, 2026

The content publishing dependency gate rejected PR 42 because the installed `parse5` 7.3.0 was affected by [GHSA-wp8c-jm64-5g84 / CVE-2026-133245](https://github.com/advisories/GHSA-wp8c-jm64-5g84). The affected range is `>=7.0.0 <8.1.1`; the maintained fix starts at 8.1.1. The failed content release was left pending, with the previous production release and successful content watermark intact.

## Source correction

- Pin the development/test dependency `jsdom` to 29.1.1, whose maintained dependency range supports the fixed parser.
- Regenerate the lock so the installed `parse5` is 8.1.1. Do not force an unsupported parser major into jsdom 26.
- Declare supported Node versions as `^22.13.0 || >=24.0.0`, matching the new tool's requirements within this application's existing Node 22-or-newer policy. Existing Node 22 CI is retained; no hosting setting changes are part of this change.
- Retain the existing dependency gate, raw advisory reports, pinned CMS security patch verification and strict protected PR process. No new advisory exception or audit suppression is added.

The lock changes are confined to this development dependency graph and root metadata; browser-processing dependencies are unchanged. jsdom is used for content/editorial checks and test DOM environments. This finding is not evidence of a compromise of the static production website.

## Regression coverage

`tests/html-parser-security.test.ts` checks the previously crashing adjacent isolated-surrogate input using the installed parser and verifies that following ordinary content survives. The old installed 7.3.0 throws `RangeError` for that local fixture. A second test verifies the links, ordered lists, image alternative text and captioned table structure used by the publication workflow after the major jsdom upgrade. The full existing suite remains required.

The first export check exposed a real memory regression: constructing a full jsdom Window for every expected editorial field exhausted the default 2 GiB Node heap. The expectation helpers now use detached `JSDOM.fragment` nodes, preserving the same independent HTML parser and all semantic assertions without a Window per field. A child-process regression checks 1,000 field/body expectations under a 192 MiB heap. No heap-limit increase or skipped assertion is used. The initial failing log is retained.

Fresh dependency audit, lint and type checks pass locally, and the full local suite passes **2,185 tests in 111 files**. Compiled CMS/production build, public checks, 55-view export parity, route crawl, source/codec checks and package integrity also pass. A rerun launched with an incorrectly relative temporary-directory variable failed local fixture paths; the retained rerun with an absolute directory passes all 2,185 tests without changing assertions. Exact-head protected CI and hosted publication remain separate release gates; their authoritative results are the actual run receipts, not this source note. Raw npm findings covered by the existing independently verified CMS backport remain visible; other high/critical findings still block publication.

## Pending article

The saved article and original image are preserved in Content Review at `0cafad88e23dd78fe0496c255243eb3d24ddb4a4`. Its frozen candidate is PR 42, `66ce0018ee3e318f611074f916e10df557b40548`. After this maintenance release, use the existing publisher's supported recovery for an advanced application base and rerun fresh exact-head checks. Do not edit frozen branches/state manually, acknowledge an unpublished source or create another copy of the article.
