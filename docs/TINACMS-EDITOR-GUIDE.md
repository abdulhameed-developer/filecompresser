# FileCompresser content editor guide

Updated 4 December 2026. Use **content-review** for ordinary TinaCMS editing. Save stores valid changes in Git immediately. Publication is a separate, validated operation; a successful Save does not mean the content is already on filecompresser.com. The [batching operating guide](TINACMS-BATCHED-PUBLISHING.md) records the exact activation and hosted acceptance status.

## Editor release status — 4 December 2026

The normal hosted editor saves to **Content Review**. Saving and making a change live are separate steps. Persistent Save confirmation and protection against older open forms are released and have been exercised in the hosted editor. A further correction for a cold image-preview timing defect has been merged; its actual hosted cold-preview sequence and exact production-provider/source verification now pass.

Use the recovery steps below when a Save cannot be confirmed, and preserve entered text before resetting or reopening. Detailed source/build status is in the [reliability audit](TINACMS-SAVE-RELIABILITY-AUDIT.md) and the maintainer evidence at the end of this guide. The actual scheduled publication event is not yet verified; a manual check is a separate operation with the same safety gates. The maintainer has opened an [official Actions Community question](https://github.com/orgs/community/discussions/214729) about missing timer runs. For an urgent eligible update, use the documented safe manual check; it still follows normal validation and protected publishing.

## Everyday editing and Save recovery

Open the hosted editor normally. It should select **Content Review** (`content-review`) before you start. The branch panel identifies the actual branch; `main` is the live application branch and remains viewing-only for CMS writes. The public build and Cloudflare production branch stay `main`.

If you deliberately view another branch, **Switch to Content Review** is available when the form is clean. Save, upload and unsaved changes prevent branch switching. Do not reset or reload entered text merely to change branches. **Download unsaved draft**, when present, saves a local JSON backup; it does not save a CMS record or publish content. The backup action is also available for dirty forms on Content Review.

The editor checks fields, links and the current content inventory before writing. A Save is confirmed only after one identified content request and exact record readback. The editor keeps **Save needs attention** and verified Save messages in the field panel, so their meaning does not depend on a temporary notification.

| Message/state | What to do |
| --- | --- |
| Saved to Content Review | The record is stored. Eligible changes still await a validated publishing batch. |
| Saved as a draft | The record is stored and stays out of normal public pages. |
| Save needs attention / invalid field | Read the exact field or record named, correct it and Save again. Entered content stays in the form. |
| Another edit was saved after you opened the record | Preserve your unsaved draft, reopen the latest saved record, compare and reapply your intended edits. Repeated Save does not overwrite that newer record. |
| Earlier Save needs confirmation | Do not send the same write again. Use **Check saved content** for a read-only check. |
| Earlier Save is verified | The earlier request is stored. Any newer entered text is still separate; preserve it, then open the saved record to continue. This is not a second Save or a publication. |
| Upload/Save timeout | A timeout does not prove the server did nothing. Keep entered content and the selected image; inspect the saved record/library before a controlled retry. |

**If an image preview is unavailable:** the image can be correctly stored even when its preview cannot be loaded. Do not upload the same image again merely to repair the preview. Preserve the saved reference and inspect the library. The display-only fix resolves verified review media without changing the stored path; the final hosted cold-preview check passed separately and is recorded in the maintainer evidence.

The stale-record check reads the saved version before an update. Tina does not expose atomic version locking between two independent editors, so this reduces old-form overwrites without claiming a server-side lock.

## Save and publication are different steps

The automatic publication path is configured to check eligible public content every two hours at **00:17, 02:17, 04:17, …, 22:17 Asia/Karachi**. GitHub can delay scheduled runs; this is a cadence, not an exact delivery-time guarantee. Several Saves are captured together in one content batch, checked through a protected GitHub pull request, then deployed to production after the normal checks pass. A later Save while a batch is processing stays pending for the next batch.

The account's Free-plan limits do not provide Tina's paid Editorial Workflow. This project uses ordinary Git branches, protected pull requests and verified production deployments instead. The branch switcher is enabled. No separate Draft/Ready/Approved workflow buttons or approval booleans have been invented.

| Working state | What it means here |
| --- | --- |
| Saved | Tina confirms the Save and the reopened record contains the edit on **content-review**. This does not publish it. Ordinary Saves do not start full hosting builds or create individual previews. |
| Draft article | **Include in approved publication** is off. The saved article and draft-only assets stay outside the normal public batch, pages, links and sitemap. Draft source is still in this public Git repository. |
| Eligible content | A complete article has **Include in approved publication** on, or an existing public record has changed. Validation and public-source comparison decide whether a batch is needed. The existing field label does not mean Save grants an independent approval. |
| Batch pending | One captured source snapshot is in a protected publishing PR or awaiting its checks/deployment. More Saves remain safe and can belong to a later batch. |
| Published | The publisher records **PUBLISHED** only after the matching main CI, Cloudflare production deployment and actual public source checks pass. Open the changed canonical page to verify the rendered result. |

The editor refuses Save and media writes on **main**. Main protection retains required pull requests, strict/up-to-date `check` from GitHub Actions App 15368, resolved conversations, dismissal of stale voluntary approvals, disabled force pushes/deletion and owner/administrator enforcement. Required approving reviews are 0 and latest-push approval is off. The batching App uses the normal protected merge path; it cannot change those protections. Supervised acceptance can prepare a batch while automatic merging is separately disabled. See the [operating guide](TINACMS-BATCHED-PUBLISHING.md) and [applied release policy](SINGLE-OWNER-RELEASE-STATUS.md) for the current status.

## Start an editing session

1. Open the site's `/admin/` editor and sign in through the normal Tina login. Never put a password or token in a content field or chat.
2. Confirm the panel shows **Content Review** and `content-review`. It is the normal default. If another branch is shown, preserve unsaved text and use **Switch to Content Review** when the form is clean. If the authoring branch is unavailable, do not edit main as a workaround.
3. Open the correct collection and existing record. Keep article filenames stable once published. Homepage, tools, information pages and settings are fixed records; adding a section does not create a new tool or route.
4. Make a small, purposeful change. Keep a copy of unsaved text before resetting, reloading or switching branches. Check the selected branch again before Save.
5. Read any named validation error and repair that field. The editor also checks the current branch's other records and links, so an error can name another page. A rejected Save does not submit the pending content.

## Creating a new article

Choose **Blog posts → Add File**. Use a stable lowercase hyphenated filename and inspect its displayed value. Keep published filenames stable. Fill the title and all fields required for your current draft/publication state; an unfinished draft may omit publication-only fields but must still pass general validation. Leave **Include in approved publication** off until the whole article is ready for public release.

Click Save once, read its confirmation and reopen the saved article. If a new-article request has an uncertain result, check saved content and look for the existing article before creating another one. Changing a filename cannot confirm the earlier request. Test-only experiments belong in owned unpublished fixtures, never an existing owner draft or published article.

## Where content appears

| Collection | Fields / expected result |
| --- | --- |
| **Homepage** | **Main introduction**, **How it works**, content heading/introduction/sections, helpful links and FAQs. Keep the introduction short enough to reach the file tools easily. |
| **Tool pages** | Select the exact tool. Content heading, introduction and sections appear in the guide **below the file workspace**. Related tools appear below content. These fields do not change formats, processing engines, limits, settings or action labels. |
| **Blog posts** | Create/edit a filename, title, short introduction, dates, reading time, illustration/image, optional attribution/topics/SEO, **Related tools**, article blocks and further-reading links. Unfinished articles can remain excluded drafts. |
| **Information pages** | About, Contact, Privacy, Terms, Disclaimer and Blog listing. Sections provide paragraphs, bullets and links; About/Contact have suitable card/detail styles. Legal pages should retain readable text. |
| **Site identity and SEO defaults** | Real publisher/brand, title suffix, default description/sharing image, monitored support mailbox and verified official HTTPS profiles. Do not invent business details or a response-time promise. |
| **URL redirects** | Owner-reviewed old addresses and final published destinations after a genuine rename/archive. Do not add redirects for addresses that still have published pages. |

## Bullets, numbered steps and links

### Homepage and tool sections

Open **Content sections**, add/open a section, then use **Content — paragraphs, lists, links or safe HTML**. This is a text field, not a rich-text toolbar. Enter one item per line, with blank lines between separate paragraphs/lists:

```text
Read the [privacy explanation](/privacy) before starting.

- Keep your original file.
- Check the downloaded result.

1. Choose a file.
2. Review the settings.
3. Process and download.
```

Links use `[descriptive text](/published-page)` or `[descriptive text](https://example.com)`. A `#section-anchor` is also supported; verify that the actual section exists. Use the canonical page address, for example `/wav-compressor`, rather than its `/wav-to-mp3` alias. Encode spaces in a real uploaded filename as `%20`. This is a small supported link syntax, not every Markdown extension; keep labels plain and use a dedicated Link field for a complicated destination.

### Blog articles

Under **Article content → Add**, choose **Bullet list** or **Numbered list**, then add one item per row. The live Phase 4 list control uses named **Add item**, **Move item up/down** and **Remove** controls for plain text lists, with row-level feedback. This supported replacement addresses a reproduced native render loop when empty/unsafe scalar rows open; its compiled local attempt 6 acceptance passed within the scope above. Choose **Section heading (H2)** and **Subheading (H3)** for structure; the article title already supplies the page H1. Paragraphs, list items, table cells and highlighted notes accept the inline links above. The separate **Link** block provides link text and destination fields. A table needs one cell per column in every row.

### Information pages

Use each section's **Paragraphs**, **Bullet list items** and **Section links**. One list item makes one bullet. Paragraphs/bullets support inline links. HTML here is displayed as text; do not paste a full webpage to change the layout.

## Choosing article tool links

In **Blog posts**, find **Related tools** below **Supporting topics**. Select the tools the article actually discusses from the 14 named canonical choices. This controls the **Put this guide into practice** links independently of the cover/fallback illustration. An empty or missing selection preserves the existing suggestions; clearing it does not mean hide every tool link. Unknown tools, aliases and duplicate selections are rejected.

The existing unpublished PNG measurement article selects **PNG Compressor** in review source and the protected selected-article preview verifies its rendered action. Its body, dates, other fields and `published:false` state are preserved; its SHA-256 is `ddd10bcd0b69e498d08b070e725dd71bf3f36a873e6fe2118a3d3cacd498cc93`. Do not edit, Save, publish or use this article as a native test fixture.

Article table captions remain visible outside the horizontal data scroller; the native table and keyboard-focusable scroll region share the visible caption as their accessible name. Wide data can scroll without taking its context offscreen. The selected PNG article passed the 36 protected preview frames above, including the visible caption/action layout. Complete route coverage and sequential keyboard behavior remain untested.

## Safe HTML: supported content only

On Homepage/Tool section content, supported HTML fragments can be entered directly. In articles, choose the explicit **Safe HTML** block. An ordinary article Paragraph displays HTML-looking text literally.

```html
<p>Read our <a href="/privacy">Privacy Policy</a>.</p>
<ul><li>Keep the original.</li><li>Check the result.</li></ul>
<ol><li>Choose a file.</li><li>Download the output.</li></ol>
```

Supported tags are `p`, `br`, `strong`, `em`, `b`, `i`, `code`, `a`, `ul`, `ol`, `li` and `blockquote`. The only supported attribute is a quoted `href` on a link. Close tags in order. Scripts, styles, inline event handlers, forms, embeds/iframes, HTML images and arbitrary attributes are rejected. Use the real image controls for images. This is content formatting, not permission to add page code, tracking, canonical tags or advertisements.

Ordinary content links accept a site path, section anchor or full HTTPS address. **Further reading** has a different rule: a complete HTTP(S) reference address. Unsafe schemes, credentials, malformed escapes and control characters are rejected. A safe-looking link is not proof that an external source is correct or still reachable; open and check it in the preview.

## Images, alternative text and captions

The article **Featured image (optional)** and **Uploaded image** block use the shared image library. Choose **Choose Image** to select existing media or **Upload new image** for one new file. The upload can also accept a single dragged file.

- Use an actual **JPG/JPEG, PNG, WebP, GIF or AVIF** image, non-empty and no larger than **10 MiB (10,485,760 bytes)**. SVG, HTML and other formats are not editorial uploads. Renaming a different file does not make it valid; format/signature checks apply.
- Confirm the review branch first. Choose a new filename instead of replacing a shared image in place. Media can be referenced by other pages; do not delete it without checking those uses. Selecting a branch is not proof of a separate isolated media library.
- Add meaningful **Alternative text** describing the information a reader would miss. A filename or keyword list is not an adequate description.
- Add an optional plain-text **Caption** when it helps explain the image or credit its real source. It appears below the image and does not replace alternative text.
- To remove an optional featured image, clear its image, alt text and caption together to restore the fallback illustration. An uploaded-image body block needs a valid image and alt text; remove the block if unused.
- Keep a source/rights record for externally supplied artwork. Do not invent ownership or paste random remote image URLs. The editor accepts the site's managed library and supported same-project Tina image paths; the public build checks the actual local asset.

Hosted N2 also verified missing featured-image alt text at actual Save: “Choose an image and add alternative text, or clear all fields...” refused the write; confirmed Reset restored the original alt and clean form with no Git change. An initially blank alt field alone left Save enabled, so do not treat every invalid field as inline-disabled: BeforeSubmit may provide the actual refusal. The main-branch guard likewise refused BeforeSubmit with no backend write; confirmed Reset restored clean state and the editor returned to review. Settled native evidence: `featured-image-final-settled.png` and `owned-final-native.png`.

The current native media-library overlay has an upstream keyboard limitation: Escape does not close it, focus is not trapped, and its close icon is not named. Do not reload the page with entered text to close that overlay; preserve an unsaved draft before restarting an editing session. This limitation is recorded rather than described as an accessibility pass.

Upload errors keep the previous selection. Read the message, choose a corrected file and try once more. A file appearing in the media picker is not proof that its page is saved, deployed or visually correct; verify the saved record and eventual public page; ask for a deliberate protected preview when visual review is needed.

## FAQs: choose what visitors should see

**FAQ display** has three deliberate choices:

| Choice | Public behavior after a successful content batch |
| --- | --- |
| **Use existing FAQs** | Built-in fallback questions; custom rows can remain stored without being displayed. |
| **Use the questions below** | Your completed custom questions and answers. Choose this when you want those edits displayed. |
| **Hide FAQs** | No visible FAQ list and no matching FAQ structured data. |

Finish both the question and answer, or clear/remove both. A wholly empty row is ignored; a half-filled row is invalid. Answers support ordinary inline links, not arbitrary HTML. After publishing, open the actual question and check the answer; a saved custom row alone does not prove that Custom mode was selected.

## Search fields and truthful attribution

Write an accurate **SEO title** and **SEO description** for the actual page. About 50–60 and 140–160 characters are helpful targets, not rigid minimums or ranking guarantees. Current safety limits are one line, at most 160 and 350 characters respectively. Optional blank overrides use the existing page defaults; Information-page fields marked required must be completed.

Article **Author attribution** is optional. Use the real author/site publisher: complete the name if using attribution, and use a real optional author page. Clear the entire group to use the configured publisher. **Category** and **Supporting topics** are descriptive labels, not keyword meta tags, new category pages or a ranking promise.

The system computes canonicals, robots rules, structured metadata and sitemap entries from the approved site/route configuration. There is no normal editor switch to make a draft indexable. Do not insert duplicate H1s, canonical/meta/JSON-LD tags, keyword lists or claims unsupported by the actual tool. Keep every processing promise accurate: no guaranteed reduction, universal seconds claim, invented benchmark or resizing capability.

Use the real **Original publication date** in `YYYY-MM-DD` for internal search metadata. Visitors see one **Updated** date. Change **Last updated** only for a substantive content change or meaningful editorial review; leaving it empty uses the original date as a truthful fallback. A published/reviewed date cannot be in the future, and Last updated cannot predate publication. The reading-time estimate is editorial; Tina does not calculate it automatically.

The exact owner-supplied prohibited terms are maintained in [the shared vocabulary policy](../lib/editorial-vocabulary.mjs). Treat that file as authoritative rather than copying a list that can drift. Rewrite the reported term in natural language; do not use spelling tricks, markup or invisible characters to evade validation.

## Save, wait for the batch and check the live result

1. **Save on content-review.** Confirm its name before editing or uploading. Read validation errors and repair the named fields. After a successful Save, confirm the saved/clean state, reload and reopen the record. Do not assume a changed form has been saved. Do not reset or fast-forward the authoring branch to synchronize it; a maintainer must preserve all saved edits when reconciling application changes.
2. **Choose publication deliberately.** Leave **Include in approved publication** off while an article is unfinished. Turn it on only when the whole article is ready for public publication and all required fields are valid. For an existing public article, an eligible saved edit enters the next batch. **Archive on approved publication** removes an article only after a successful batch; update incoming links and prepare a valid redirect before saving.
3. **Let one batch collect the edits.** Normal Tina Save does not invoke the urgent path or start a full preview build. The two-hour checker skips formatting-only, draft-only and other changes that do not alter public output. A captured snapshot stays fixed while its checks and deployment run; a later Save is not falsely marked published with it.
4. **Use the urgent check only when needed.** Open **GitHub → Actions → Batched CMS publishing → Run workflow → main → operation: check**. This follows the same content validation, protected PR, CI and production gates. Do not choose **seed**; it is restricted one-time initialization, not an editor publish button. Do not create duplicate publishing PRs or bypass failed checks.
5. **Read the publication result.** **NO_CHANGES** means no eligible public difference was found. **BATCH_CREATED** or **AWAITING_CHECKS** means the content is saved but not yet verified live. **VALIDATION_FAILED**, **DEPLOYMENT_FAILED** or **RETRY_PENDING** needs the named issue investigated; the previous successful watermark stays intact. An urgent check and a successful Git push are not publication proof.
6. **Verify the canonical page after PUBLISHED.** Check the recorded PR, exact main CI and matching Cloudflare production deployment, then open the real URL. Review desktop/mobile, bullets/numbering, links/anchors, images/alt/caption, FAQ mode, metadata and useful next actions. Confirm no unrelated content changed.

A deliberate protected draft preview remains available to maintainers for layout review. The maintainer supplies its exact branch/commit URL; ordinary authoring Saves do not promise a preview. A remote draft preview requires verified Access protection, including anonymous denial and successful owner login. `noindex` alone is not privacy. Keep drafts out of public hosting when that protection is unavailable. Never upload an isolated review artifact as production.

This GitHub repository is public. Access protects a rendered preview, not draft text, source history or media committed to public branches. Keep confidential material out of this repository and its uploads. “Draft” means excluded from the normal website publication, not confidential storage.

## When a change seems missing or Save fails

| Symptom | Check next |
| --- | --- |
| Custom FAQ saved but old questions shown | Confirm **Use the questions below**, then the batch result, published commit and production deployment. |
| A section/link/list is missing | Confirm the right record and branch, completed fields, saved reopen, batch result and exact production commit. Tool guide sections appear below the workspace. |
| Save/Reset disabled | There may be no unsaved change, an active operation or a failed submission awaiting a correction. Read the visible panel. After a conflict, preserve the draft and reopen the latest record rather than changing a character to retry blindly. |
| Save says main is live | Preserve unsaved text, then use **Switch to Content Review** when clean. Do not bypass the safeguard. |
| Save succeeded but the site is unchanged | Check whether a scheduled batch has captured the edit and reached **PUBLISHED**. A pending/failed batch, draft-only edit or no public-source change does not produce a new deployment. |
| A branch/content-read check fails | Keep the text in the form, confirm the branch is indexed/reachable in TinaCloud, and let the maintainer investigate. No partial inventory is approved. |
| Another page/link is named | The branch-wide check found a missing published destination, duplicate/bad path, alias or related issue. Repair the named reference; a draft is not a published link target. |
| A batch or deployment fails | The previous working production release and saved authoring changes remain. Read the named validation/CI/Cloudflare error; let the maintainer repair or retry the retained batch safely. Do not blindly clear caches, create duplicate PRs or push unrelated patches. |
| Image rejected | Check file bytes/type/10 MiB limit, allowed managed path and alt text. Library selection and asset existence are different checks. |
| Archive/rename rejected | Update existing links and add a valid direct redirect to a real published replacement. Do not delete the stored history or introduce loops/chains. |

Content has a **2 MiB per-record** safety limit; oversized material must be shortened or split into meaningful separate articles. The final build also checks inventory/resource bounds, media existence and redirect/link graphs. These checks do not replace owner review, legal accuracy, screen-reader testing or reviewing the downloaded tool output.

See [SEO operations](FILECOMPRESSER-SEO-OPERATIONS-HANDBOOK.md), [formatting details](CMS-CONTENT-FORMATTING.md) and the current [Save audit](TINACMS-SAVE-RELIABILITY-AUDIT.md). The historical Phase 4 records retain their original scope.

## Maintainer reference: preparing the review preview

This is the engineering setup reference, not an extra step for ordinary content editors. The live Pages dispatcher is `node scripts/review-publish/cloudflare-build.mjs`: main preserves `npm run deploy:check`; review branches use the protected review gates and isolated preview build. The exact protected deployment and owner/anonymous acceptance are recorded above. Do not infer a later source or fixture preview passed from deployment 722.

The branch alias replaces non-alphanumeric characters with hyphens and uses lowercase: for example `review/editorial` corresponds to `https://review-editorial.filecompresser.pages.dev`. This is an example, not a claim that this branch/URL has been created. Check the actual build's branch, source commit and URL.

The private local builder is `node scripts/review-publish/build.mjs`. It stages private real copies of installed dependencies, including real package/scope/cache directories; it does not modify shared vendor files or weaken security/notice checks. Earlier package-root-link staging failures are retained as failed harness attempts. Maintainers supply `FILECOMPRESSER_REVIEW_BRANCH`, a loopback `FILECOMPRESSER_REVIEW_ORIGIN`, and a new private `FILECOMPRESSER_REVIEW_OUTPUT` directory. `FILECOMPRESSER_REVIEW_DRAFTS` can explicitly select complete unpublished article filenames as a JSON list; otherwise changed unpublished article records are selected against the fetched main baseline. Only that isolated copy temporarily includes the selected drafts. Source remains unchanged, normal content/build gates still apply, and an existing evidence directory is not overwritten.

For remote review, actual Cloudflare branch/SHA metadata and a clean committed checkout must agree. `FILECOMPRESSER_REVIEW_ACCESS_VERIFIED=true` is **only an operator attestation** after real anonymous-denial and owner-login evidence; it does not configure or enforce Access. Do not set it as a shortcut. The protected 722 deployment passed those access checks and the selected PNG render. Check actual current preview branch/token/selection settings before changing them; earlier settings showing branches None and no preview token are historical, not the current acceptance state. Access remains restricted to the existing owner; adding staff requires action-time approval.

For a new access setup, the first remote deployment can use the explicit **published-only bootstrap**: it renders no selected drafts and includes no editor. Use it to verify anonymous denial and the owner's actual login before attesting Access protection. A successful bootstrap build alone does not prove that a protected draft preview works. Keep draft output disabled until those access checks pass.

## Historical owned article prose checkpoint

A real owned-article preview revealed that H3, numbered-list and Safe HTML prose did not share the 680-pixel reading column. The two-file fix `2c1ed0b` passed a private actual-source `6c0163` plus fix build: 31 HTML views, all noindex, owned article rendered, protected existing PNG route absent and admin absent. Actual geometry at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 pixels confirms matching left/width for H2/H3/UL/OL/HTML with no overflow; desktop/phone before-and-after images were read. This is local after-fix proof, not final hosted release proof or full-site keyboard/WCAG certification. Setup attempts stopped by the symlink guard and an incomplete-copy build are retained as local setup failures. Evidence basenames: `prose-after-nine-width-geometry.json`, `prose-after-desktop.png`, `prose-after-phone.png`, `owned-preview-desktop-formatting.png`. Final candidate fdc passed its eight local gates, exact protected preview and final main publication; remote review/native cleanup readback passed; the official six PageSpeed samples measured earlier M before this CSS change.

## Historical implementation checkpoints — 2–3 December 2026

The following paragraphs preserve earlier setup states. They are historical evidence, not current editor instructions. Consult the batching operating guide for current activation and actual hosted publication results.

### 2 December implementation plan — not active at that checkpoint

A separate implementation is in progress. Current Save and publication behavior is unchanged; per-Save protected preview builds are still enabled. Do not assume saving schedules or publishes a batch. See [the implementation checkpoint](TINACMS-BATCHED-PUBLISHING.md) for design, safety boundaries and remaining hosted tests.

### 3 December source-review checkpoint — before activation

The new batched publisher is **implemented for review, not active**. `CMS_BATCH_ENABLED` is unset. The `content-review` automatic-preview exclusion was saved and read back on 3 December; production `main` and the other preview rules remain unchanged. Until activation and hosted verification are recorded, the existing protected publication process remains authoritative. Save continues immediately on the authoring branch.

The intended editor experience separates **Save** from **Publish**. Save retains your work immediately on `content-review`. After activation, eligible public edits are checked every two hours at even hours, minute 17, Asia/Karachi. Several Saves become one protected publishing PR and one verified production release. A successful Save never means the content is already live. Draft-only edits and uploads stay outside that public batch; existing FAQ display, lists, links, HTML and publication validation still apply.

Keep editing on the review branch. Do not switch to `main` for an urgent Save or reset the authoring branch to synchronize it. A maintainer must preserve saved edits when reconciling code changes. A later Save while a batch is running belongs to the next batch.

After activation, an urgent check is available in **GitHub → Actions → Batched CMS publishing → Run workflow → main → operation: check**. It follows the same validation and normal protected publication gates. **Seed** is a restricted one-time initialization operation, not an editor publish button. No terminal command is needed for the normal manual check.

Check the workflow's `PUBLISHED` result, recorded PR, main CI and Cloudflare production identity, then open the actual canonical page to verify text, links, images and metadata. `NO_CHANGES` can be correct for formatting-only Saves or inactive FAQ rows; select the intended display mode before expecting custom rows to render. Failed or pending publication retains your saved content and the previous successful watermark; do not delete history, make duplicate PRs or bypass checks to retry.

See [the batching operating guide](TINACMS-BATCHED-PUBLISHING.md) for current activation status, schedule limits, draft safety, troubleshooting and the hosted acceptance checklist. At this checkpoint, the new hosted batching tests and first real batched production publication are not yet certified.

The first hosted Save tests passed on 3 December: four edits remained saved while Cloudflare skipped their preview builds. During supervised acceptance, checks can prepare one PR while automatic merging remains separately disabled with `CMS_BATCH_AUTOMERGE_ENABLED` unset. This maintainer safeguard does not delay Save. Automatic publication becomes operational only after its normal protected release and actual live verification are recorded; the source-review checkpoint is not a publication announcement.

## Historical Phase 4 checkpoint — 1 December 2026

The following release identities and native evidence describe 1 December only; they do not identify the current production commit or current authoring head. In particular, the old review-branch fast-forward is a historical operation, not an instruction to overwrite saved authoring work.

1 December 2026 final publication checkpoint. The Phase 4 code, prose corrections and genuine `/compress` description are publicly verified. Named hosted native create/edit/upload/typing/validation/Reset and six-collection Save → Git checks passed. Remote review synchronization/source cleanup is verified; final native Redirect/media readback also passed; the protected PNG draft remains unpublished.

**Final 1 December checkpoint:** Final public main is `329f13e81c2574e17b5cb2ea6452e5f14f822a4b`, exactly the final fdc candidate tree `b2d2b6014c00c922b3efb12cfda1d0fd6556cf4b`. GitHub CI `46601462438` and Cloudflare `43d2462c-afff-42b1-bc97-f303e9b3a3e9` PASSED. Publication artifact `15464491200` verifies stable exact source across 28 served views / 27 canonicals; the genuine 138-character `/compress` description is live. Four negative checks for owned post/asset/redirect and the existing excluded PNG route return 404. IndexNow run `46602072862` sent exactly one `/compress` POST with zero retries; HTTP 202 is recorded as **RECEIVED_KEY_VALIDATION_PENDING_NOT_INDEXING_PROOF**. The ledger advanced to main `329f13e` with one attempt. Repository enablement is now true and production has no override. Prepared/final/evidence artifacts are `15463479345` / `15463349929` / `15464995117`. This is a real notification receipt, not crawling, completed key validation, indexing or ranking proof; do not retry blindly. **Remote review synchronization/source cleanup is verified**; the final native Redirect/media cleanup readback also PASSED. Remote `content-review` now fast-forwards normally to exact main `329f13e`, with zero tree diff. Source readback verifies all 29 original records restored while preserving the genuine description, protected PNG hash and absence of owned post/image/FAQ/redirect. Native Tool reopen shows the exact 138-character description, six original FAQs/no owned row and clean Save; Posts shows six original rows/no owned file. Final native Redirect/media readback also PASSED: Redirect rules show “There are no items” with clean Save; the full unfiltered current-branch Media Manager lists only `pipeline.webp` and no owned test image. No image was chosen or Saved; normal reload closed the manager. Evidence: `.qa-results/phase4/finish-20261201/final-current-branch-media.*`. This verifies current-branch cleanup, not a purge of immutable history or physical CDN copies; no permanent delete was performed. Receipt: `.qa-results/phase4/publishing/pr7-inventory-20261201/FINAL-review-cleanup-PUSHED.json`. The protected original PNG draft remains unpublished and unchanged. AdSense and automatic RUM remain disabled; external search/provider outcomes retain their own limits.

## Historical Phase 4 release and native acceptance — 1 December 2026

Final public main is `329f13e81c2574e17b5cb2ea6452e5f14f822a4b`, exactly the final fdc candidate tree `b2d2b6014c00c922b3efb12cfda1d0fd6556cf4b`. GitHub CI `46601462438` and Cloudflare `43d2462c-afff-42b1-bc97-f303e9b3a3e9` PASSED. Publication artifact `15464491200` verifies stable exact source across 28 served views / 27 canonicals; the genuine 138-character `/compress` description is live. Four negative checks for owned post/asset/redirect and the existing excluded PNG route return 404.

Hosted native acceptance passed the five formerly absent-topics posts (Add enabled, no warning, untouched clean forms), real per-key filename typing and an owned unpublished 12-block post with metadata/two topics/PNG tools/references/images. Native create `fd425168`, real 65,252-byte upload/media Git `6aabb3e`, post update `31648a8`, reopen and asset HTTP 200 passed. All six collections have actual native Save → Git proof; redirect reload passed after the retained vendor/bootstrap failures. Invalid title/description/date/HTML were refused; unsafe numbered-list content produced the actual BeforeSubmit field-path error, then repair allowed Save. Missing featured alt produced the actual Save error; Reset restored the original alt/clean state with no Git write. The main guard refused BeforeSubmit with no backend write and Reset restored clean state. An initially blank alt field alone left Save enabled, so do not label all invalid input inline-disabled. Final public cleanup is verified; remote review/source cleanup and native Tool/Posts readbacks passed; final native Redirect/media readback also passed; all repository/source/current-branch/native cleanup gates are closed.

Actual owned preview `73aa1e2a` / source `6c0163` passed all 12 blocks/featured image, seven-FAQ visible/schema parity, owned 301 redirect to `/privacy` 200/noindex, exact source/marker and six anonymous Access 302 probes. Final cleaned preview `66333641-ae78-4f54-9989-bc4006b7a2ba` passed owner HTTP 200/noindex with exact fdc source, `sourceMatches:true`, `drafts:[]`, `indexable:false`. Historical selected-PNG preview 722 / source 52bb retains its separate 36-frame evidence. Immutable earlier previews can retain historical fixtures; final public negative checks do not erase history.

Retained earlier failures include e8 CI `46581984788` / Cloudflare `a5399ef6` on the new critical cross-spawn advisory; the owner-approved c4 lock-only remedy passed 13 local gates, 1,620 tests / 86 files, 707 stable pins/lock and 387 exports with zero critical/production audit findings. The first actual owned upload selected the file but S3 PUT was CSP-blocked (signed GET 200/CORS 204, no binary/Git asset); N2’s exact project-prefix admin CSP fix and character-key filename fix later passed actual hosted retests. Preview `7b6db1ca` failed two hardcoded 29-record tests at the legitimate 30-record inventory; the final publication-test fixes preserve support for owned drafts, published additions and archives. QUIC/vendor bootstrap failures remain retained; fresh ordinary sessions succeeded without security/transport changes. No validation, dependency disposition or security gate was weakened.

## Historical bootstrap and local evidence

The one-flag branch-switcher commit `4a87d96` passed 13 local gates and 1,330 tests, successful [GitHub CI 46378642563](https://github.com/abdulhameed-developer/filecompresser/actions/runs/46378642563), Cloudflare production deployment `705d7949-8c62-43c2-bc5b-acd09870009f`, and exact live-source checks for 28 served views. That historical one-flag migration was later superseded by later public releases above.

Root then created **content-review**, selected it in the actual hosted Free-plan editor, changed only `/compress`'s SEO description, Saved, reloaded and reopened the record. Git commit `b337aa59deebbac8dbc2d589a93c41519f2994d8` matches that exact semantic change. Main was then `4a87d96`; historical public N1 did not contain the new description, which was preserved through review synchronization `2d910ca` and later published exactly on final main `329f13e`. Evidence: `.qa-results/phase4/bootstrap-live-4a87d96/hosted-review-save-guard.json` and native saved/reloaded/reopened captures.

Historical chooser attempts timed out three times without selection/write. On 1 December the supported custom chooser did select the owned file, then the actual S3 PUT was blocked by the missing admin CSP permission; no binary/Git upload occurred. N2 contains the narrow project-prefix fix; later actual upload/reopen passed with the 65,252-byte owned asset, media Git `6aabb3e`, post Git `31648a8` and asset HTTP 200. Source/local upload checks and the earlier timeouts retain their separate scopes.

A later ordinary hosted media-manager reload failed **before the application loaded** with `ERR_QUIC_PROTOCOL_ERROR`, after the earlier genuine Save/reload/reopen passes. There were no pending content changes. Keep both outcomes: this failure does not undo the saved Git record, and the earlier pass does not establish reliable repeated reopening. Private receipt: `.qa-results/phase4/resume-2/hosted-reload-failure.json`.

The candidate's custom image button produced a trusted HTML chooser event in local Chrome. Compiled local attempt 6 also verified the global native File System Access invocation and a controlled HTML fallback upload/Save with exact image bytes. The native operating-system selection itself is qualified, not an unqualified picker pass; an HTML chooser-event wait cannot prove native OS selection. These disposable local results do not establish hosted upload or branch isolation.

The earlier compiled attempt 5 completed 22 functional checks but **failed its strict console gate** on invalid/empty native list rows. The supported plain-list replacement then passed compiled local attempt 6: 25 named checks, all six collections' Save/reopen, invalid-row rejection/repair, list controls at 320/390px, and no unexpected console/page exceptions. Safe/unsafe/empty manual list probes produced 0/0/0 warnings, against the retained earlier 0/29/29. Evidence: `.qa-results/phase4/cms/compiled-local-6/`. This is disposable local acceptance, not hosted media proof or a new run of the later schema.

The later optional Related tools field has five separately passing native scenarios in attempt 7's retained first run. That run's aggregate status is **FAIL**: a harness error-message expectation and later rapid fixture-injection/index-sync timeouts prevented full completion. Retakes were stopped; no product runtime failure was confirmed. Do not combine those five checks with attempt 6's 25 as one fresh passing suite. The actual CLI lock contains 130 field contracts; SHA-256 `9d2f275085964b8e9bc6f79af0249de32c957a6f544ea2cd60f442b485e3b072` adds only `post.relatedTools`. The later actual hosted typing/upload/native checks and final main `329f13e` supersede the old pending release status. All repository/source/current-branch and named native cleanup readbacks passed.

## Comparing a record changed in another editor

When another session has saved a newer version, the editor refuses to overwrite it with an older open form. Your text remains in the current form. Use **Download unsaved draft** to preserve a local JSON copy, open the saved record separately, compare the changes, and apply your intended edits to the current copy. Repeated Save does not override the conflict. This is a read-before-write safeguard; Tina does not expose atomic version locking between independent editors.

An uncertain new-article creation may already exist. Use **Check saved content**, then open that saved article from Blog posts. Changing its filename does not confirm a second creation. A connection timeout is not proof that an image was never stored: inspect the library before retrying and use a new filename when an existing image must stay intact.

## Maintainer release evidence — 4 December 2026

This section supersedes earlier candidate/pending labels retained in the historical evidence below. It is a source-bound checkpoint, not a claim of complete acceptance.

| Area | Verified status at this checkpoint |
| --- | --- |
| Confirmed production follow-up | Normal PR 15 merged exact head `c5e366f7978a4ab781e348779922a4059d774508` as `6f9817f2db250f702c6c9e6cc5928bb6dd66d280`. All five PR commits are ancestors and the final tree matches the verified head. Candidate CI `47277387842` passed 1,951 tests / 102 files; main CI `47278891969`, Cloudflare production `227c8237-ad0e-4aac-be6b-44d3d1bb0a2a` and public source identity passed. |
| Latest verified production fix | Normal PR 16 merged exact head `c63115b090741850f282a4cca6472644de82b198` as `d52971a6546f7fc80ff18b22a9b207b12e6d54e3`; ancestry and identical candidate/main tree are verified. Candidate CI `47281803282` passed 1,955 tests / 103 files and protected preview `117504c7-8895-4eb1-b4bb-a52fef00c54e` succeeded. Main CI `47282627287` passed. The actual hosted cold-preview sequence passed at 11:44 Asia/Karachi: category Save `86cce9fc00824010a021f4651a7d2a5743662b0f` with image group closed, then image-group open and immediate caption Save `7f5b1787c453095d1c2f3b0b91256b98535d8557`. Stored-draft confirmation, clean form and decoded 480×320 CDN preview passed; canonical JSON and the protected owner draft stayed unchanged. Independent provider/source readback passes: Cloudflare official App check identifies deployment `947b74dc-7298-4df9-9b9a-9ac762eeea33`; separate GitHub production receipt `8278812317` confirms exact `d52971a`; publication artifact `15816560502` passes all 29 source records / 28 served views / 27 canonicals with stable HTTP 200 public identity. Reload/reopen retains the exact caption and decoded 480×320 image. |
| Actual hosted Save | On the confirmed PR 15 release, owned category Save `16285e67741b9886a9ec3a597e45c90a7d729b65` and image-caption Save `9582b2cd7bae0caff43ae5bef287622dd0ba625f` both showed stored-draft confirmation and clean form state, with exact Git readback. The later cold-preview defect did not lose the saved fields. |
| Verified content publication | Manual check `47283856126` captured B `7f5b1787c453095d1c2f3b0b91256b98535d8557`, batch `be28d04afd0c745fa773865336809142d1e861ec1ce62e38f05b44d013ba986a`. One protected PR 17 / candidate `b6e5d15672ba6aa75f630dd7cbb3f46e47caaee0` consolidated eleven eligible public records; two unpublished QA posts and six unused uploads were excluded. After candidate CI `47284093602`, the App normally merged it as `aa664ade46a64d81bbb8b01c354e26d6e1d52f90`, with two parents and exact candidate tree. Main CI `47284707937`, Cloudflare production `68143b43-f2d8-4f01-9528-7f42ca7d92a3`, stable HTTP 200 release identity and all 28 served views / 27 canonicals passed. |
| Concurrent C and B-only acknowledgement | Hosted later Save C `18b9a74d144517f0a08b714505ad610c89b2b2a7` changes only owned QA `archived:false→true`, retaining `published:false`. Overlap run `47284298633` observes C but reuses B and PR 17. Reconciliation `47285359870` records `PUBLISHED`; state `1f51f184d36dadf0793781123ef2468ee847c127` is generation 3, pending null, with successful watermark B only. It does not acknowledge C. |
| Fresh draft-only no-op | Manual check `47285722449` sees later C and returns `NO_CHANGES`, eligible paths empty. No PR, application CI/commit, deployment or watermark advance; main/authoring/state refs are exactly unchanged, as is the official Cloudflare check. W remains B and generation remains 3. This manual result is separate from actual cron delivery. |
| Actual scheduled delivery | **NOT VERIFIED.** At the 11:40 Asia/Karachi checkpoint, zero genuine GitHub `schedule` events followed nine elapsed intended slots, despite an active workflow, active personal repository/owner and correct default branch. The next intended slot at that observation was 12:17. Manual checks and CI-completion reconciliation are separate evidence. No provider cause is established. |
| Large image upload | **PASSED RETRY, HOSTED SCOPE:** the generated 2,360,919-byte PNG is stored byte-for-byte; SHA-256 `1c60145c1515f1052bca2ef687491a6365d49b82fce59c90c6b0b0880bcbe252`, 1024×768 RGB, decoded pixels match. Completion was observed by the first follow-up at 22 seconds, an upper bound rather than exact transfer timing. Earlier timeouts remain retained and their cause is unproven. |

The application/content release `aa664ade46a64d81bbb8b01c354e26d6e1d52f90` is independently published and acknowledged. It is not the future final documentation-PR commit; that later release requires its own exact-source verification and retained manifest. Application releases do not automatically acknowledge CMS content.
