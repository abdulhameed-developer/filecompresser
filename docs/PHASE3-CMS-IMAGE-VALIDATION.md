# Hosted article image validation repair

30 November 2026. **Fixed, published and verified through a genuine native Save.** An existing article image renders correctly in Tina, but its field shows “Choose a raster image stored under /uploads/.” A temporary caption edit leaves Save disabled. Native Reset restored clean state; the test text was never saved.

The installed Tina GraphQL resolver maps repository images to this project's `assets.tina.io` URL for editing and maps them back on writing. Our strict local-path validator was being applied directly to that editor value. [Tina image field](https://tina.io/docs/reference/types/image), [repository media](https://tina.io/docs/reference/media/repo-based) and [supported beforeSubmit hook](https://tina.io/docs/extending-tina/before-submit) describe these extension points.

The implemented Tina-only adapter accepts the exact configured project's HTTPS asset prefix, validates the resulting local raster path with the unchanged strict validator, and normalizes only schema image fields through beforeSubmit. It preserves original form objects and unrelated links. Arbitrary hosts, different projects, unsafe encodings, traversal, query/fragment additions and SVG remain rejected. The public content reader remains local-path-only.

Actual source tests first reproduce the legitimate cloud-image rejection, then exercise the repair and unsafe-input refusals. All 13 local gates pass, including 69 test files / 1,330 tests, lint, types and production export. All 308 inputs stay stable; all 30 public HTML are identical to T except the build identifier, with unchanged CSS and 31 engine assets. The actual compiled isolated editor passes four checks: valid own-project image, native caption Save, persisted local paths/reopen, and foreign-project refusal without a write. This uses a supported local API override and copied callback sources; it is not a hosted Save or byte-identical whole-admin claim. Four aborted asset/version GETs remain recorded. [Local verification](evidence/2026-11-30/cms-image-local-verification.json) and [source regressions](evidence/2026-11-30/cms-image-validator-regression.json). Native U now accepts the existing image and enables Save. One genuine caption Save produces V `e0ecdb63de2852c8d603dc4063b885af3f304e40`: exact source guard proves only `featuredImage.caption` was added, with the original local image path, dates and article content preserved. V Cloudflare `2444466f-8601-4a93-9fc3-4fc906e61a5f` and CI `46359421672` succeed, including all 28 public content views. Hosted reopen then fails before content with QUIC on reload and one fresh canonical tab; this is retained, while isolated local reopen passes. [Native Save/source proof](evidence/2026-11-30/cms-image-hosted-save.json), [published V proof](evidence/2026-11-30/final-v-release-verification.json).

![Hosted editor: initial invalid-path error on an existing image](evidence/2026-11-30/cms-image-before-save-disabled.jpg)

[Before observation and raw evidence hashes](evidence/2026-11-30/cms-image-before.json). No original SEO content or image was replaced.

![Compiled local editor after saving and reopening](evidence/2026-11-30/local-own-project-saved-reopened-attempt2.png)

The vendor image picker still has unnamed thumbnail/delete buttons. Installed `tinacms/dist/index.js` lines 5817–5879 and 7532–7632 do not forward accessible-name props into these controls. A supported replacement component or upstream repair needs separate interaction testing; no brittle DOM mutation is introduced. This limitation is separate from the fixed path validation and from public-site accessibility evidence.

![Live editor after the real Save](evidence/2026-11-30/cms-image-hosted-saved.jpg)

The new caption subsequently exposed a separate visual issue on the article: inherited body-sized text flush against its figure edge. The scoped caption rule passes lint, five build gates and actual review at all nine requested widths, with 7.58:1 contrast and safe long-word wrapping. CSS-only W `7d652a293eeae435f15bc35f4dc3e53d346320aa` is published through successful Cloudflare and CI builds; exact public CSS matches the tested candidate. [Final W release proof](evidence/2026-11-30/final-w-release-verification.json). [Nine-width proof](evidence/2026-11-30/caption-visual-verification.json). This is separate from CMS Save correctness.

The before/after views use the same viewport widths and different scroll framing to show the caption; no pixel-parity or identical-scroll comparison is claimed.

![Before: caption flush against the image edge](evidence/2026-11-30/caption-before-390.png)

![After: caption spacing and typography](evidence/2026-11-30/caption-after-390.png)
