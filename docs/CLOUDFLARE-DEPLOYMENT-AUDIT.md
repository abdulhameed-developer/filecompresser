# Cloudflare deployment audit — Phase 3

Current release, 30 November 2026: W `7d652a293eeae435f15bc35f4dc3e53d346320aa`, Cloudflare `095f696f-eb8d-4a92-b791-8fa5a329e0b9` and CI `46361925063` succeed. The genuine Tina image-caption Save, scoped caption styling, exact public-source/CSS checks and final performance outcomes are recorded in the [current handover](PHASE3-FINAL-HANDOVER.md). The dated inventories and benchmarks below retain their original scope.

Initial history audit: 28 November 2026, Asia/Karachi. **All 390 initial records and all 76 failures reviewed.** The inventory below is the dated pre-release snapshot. The later Tina release `cbfe1207ef390e03ff566037ad0eca0ef81c0af4` passed its normal Cloudflare build (`88da830a-18fa-4128-b8f1-b632be24ec6b`), GitHub CI and exact-source public content verification. [Preserved T publication proof](evidence/2026-11-28/final-tina-release-verification.json) records that bounded result; [current Phase 3 handover](PHASE3-FINAL-HANDOVER.md) tracks the separate final smoke, performance and recovery gates. This audit does not authorize deleting history, mass-retrying builds or changing unrelated infrastructure.

## Why saved content can remain absent

Tina's Save commits source to GitHub. The public static site changes only after a matching Cloudflare build successfully publishes it. The initial inventory's newest successful record is commit `4c0d1d6`, deployment `a6a05243-a716-4428-9c85-ae53135b47bc`, while newer source commits include failed or skipped builds. The newest failed source in that initial snapshot, `b32caea`, has a real CMS validation failure: `tool/jpg-compressor.faq[6].q` is empty. A newer failed source must never be mistaken for the currently served successful deployment. Actual custom-domain bytes and rendered content are verified separately in the release evidence.

The source history confirms how the invalid row arose. Commit `42fc316` first inserted eight JPG FAQ rows, seven initially blank; later Tina saves filled the first six while the last two remained empty objects. This is recorded from individual committed JSON snapshots, separately from deployment logs. A single invalid published record blocks the complete static build, including later edits to unrelated tools. Each captured failure is still attributed to its own log and source snapshot; an empty historical log is not assigned this cause by analogy.

## Skips and frequent Tina saves

Cloudflare documents that a queued build is skipped when a newer build for the same project, branch and deployment target is queued. Frequent field-by-field saves can therefore create many history entries while publishing only a later valid snapshot. This explains an available platform mechanism; it does not prove the reason for every one of the 293 skipped rows. [Official 11 August 2026 queued-build policy](https://developers.cloudflare.com/changelog/post/2026-08-11-skip-superseded-builds/).

Commit-message skip flags are also supported. A docs-only skip leaves the earlier verified application release live; it is not a failed application build. [Official GitHub build integration](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/).

<!-- CLOUDFLARE_PHASE3_DYNAMIC_START -->

## Exact initial history inventory

Updated 2026-11-28T09:08:55.621Z. All **390** records on all **26** native dashboard pages are classified by their actual visible status. There are **76/76** failed-detail visits captured. The completed classification below uses each record's own recovered log and exact source; six initially empty captures remain preserved separately and are not assigned a neighboring deployment's cause.

| Visible status | Records |
| --- | ---: |
| failed | 76 |
| skipped | 293 |
| successful | 21 |

No canceled, queued or separately labeled superseded records were observed in this captured list. A skipped record without a deployment URL is not counted as failed. Individual skip reasons are unverified unless a recognized skip flag appears in the visible commit message.

| Failure-log classification | Records |
| --- | ---: |
| CMS_INVALID_CONTENT | 67 |
| TINA_SCHEMA_CLOUD_MISMATCH | 1 |
| ESLINT_UNUSED_SOURCE | 1 |
| EXPLICIT_EXIT_1_BUILD_COMMAND | 7 |

### Every failed record

The numbered row is its position in the full 390-record newest-first inventory, not an invented execution order. A real build can fail without publishing a URL. Public rows retain complete deployment identifiers; private account-specific dashboard URLs are omitted. Original native captures and log hashes remain preserved.

| Inventory row | Source commit | Deployment details | Detail visit | Root-cause bucket | Observed explanation |
| ---: | --- | --- | --- | --- | --- |
| 1 | [b32caea](https://github.com/abdulhameed-developer/filecompresser/commit/b32caea43c83b35dfb17cbafeaa8a2f1fed587dd) | `c777b82f-f5ab-4444-ab3b-fd3b12d29625` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 6 | [fe0f7bd](https://github.com/abdulhameed-developer/filecompresser/commit/fe0f7bd75141a1864dc0a3d54df834866acd4989) | `326ebf2b-e9a0-4037-b8f8-ae2a06046ea2` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 11 | [816ef5a](https://github.com/abdulhameed-developer/filecompresser/commit/816ef5af7a4bca506c31f3478c05b0690b0591ef) | `87457c70-d991-4bd9-bbbe-90ada6595ea2` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 17 | [fc142ea](https://github.com/abdulhameed-developer/filecompresser/commit/fc142ea9ed42f0eaa49956d05632165310ca9606) | `f0cd1c52-b91c-4ed3-a90e-129141db2f5a` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 24 | [eaf7466](https://github.com/abdulhameed-developer/filecompresser/commit/eaf74669f6f25daa9ebddfd86aded1ac5d6452e2) | `d7f617a5-ffc5-4bd1-b61e-7433b07b92a8` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 25 | [1fb5025](https://github.com/abdulhameed-developer/filecompresser/commit/1fb5025fa14512401c6489a4abe6e7601df05cb2) | `63b9fabf-47c0-4286-9dae-a2f551fe6454` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 29 | [c217541](https://github.com/abdulhameed-developer/filecompresser/commit/c217541d8c793d824518e85374096ed570d9b151) | `7fd202bd-b6bc-4b8e-948c-5ca63837a98c` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 34 | [71cbc39](https://github.com/abdulhameed-developer/filecompresser/commit/71cbc39536eb92dca09ed629251155c5c170aeab) | `2a9761a6-8a6c-4a93-aa51-84e03ffcea8e` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 44 | [77fb1de](https://github.com/abdulhameed-developer/filecompresser/commit/77fb1de35ae7e2314386c835e9094acba2f8515e) | `92a162fa-df08-4772-8e76-a3b07a191ae0` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 48 | [51aa315](https://github.com/abdulhameed-developer/filecompresser/commit/51aa315ad6ba19642eb61d6147e6d32bcd0c132e) | `e8b3d129-5271-4a05-adc0-3171ba2bcffe` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 50 | [2c4ba72](https://github.com/abdulhameed-developer/filecompresser/commit/2c4ba72cc6dfed37469f190a8dd320473bc5e7bc) | `5b02b777-9dd1-4cb3-b77e-cc4f4be42173` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 57 | [65bb80e](https://github.com/abdulhameed-developer/filecompresser/commit/65bb80e4335f45a7e86cfe3b1b597ed4f0554517) | `ff209c54-339f-44b2-bef3-a6ad5fb0b294` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 63 | [b194fe9](https://github.com/abdulhameed-developer/filecompresser/commit/b194fe90dd247613d34a141575c0a1c5b18f2055) | `92721ec3-0b1c-4011-9958-b4e59537a04e` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 70 | [eaee33a](https://github.com/abdulhameed-developer/filecompresser/commit/eaee33a9d1504a3e176f56ec0eebc941b385a24b) | `2209b420-67da-4047-ad08-aff79ce2a722` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 78 | [1aff576](https://github.com/abdulhameed-developer/filecompresser/commit/1aff576587775da94167ef76552d44f3e34c9ce8) | `4208fd77-f7b7-45ea-bae0-e501f0954438` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 82 | [d7836a4](https://github.com/abdulhameed-developer/filecompresser/commit/d7836a4136115d61713fc558063569186d43954b) | `4b7be4e8-be9e-492d-9409-14558cb70fe7` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 85 | [c2dbcc4](https://github.com/abdulhameed-developer/filecompresser/commit/c2dbcc41173f08b6e500195959c6e1a4f66aacc8) | `11027e78-a86c-4ec4-bdb1-82eca5ceef79` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 91 | [785e9f5](https://github.com/abdulhameed-developer/filecompresser/commit/785e9f56c694cb71d018ea76e9748a6aad63cfa4) | `2a798893-ff61-49ec-8760-64ef164bd2e4` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 100 | [92d4533](https://github.com/abdulhameed-developer/filecompresser/commit/92d4533ca1aed1d6b2e72d88da1fde32b784fad5) | `5d655294-220e-4c9d-8cdf-ad1d22041800` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 103 | [64ba0d2](https://github.com/abdulhameed-developer/filecompresser/commit/64ba0d294911fc3232046e26542b63d481a0bdfe) | `a0a0a5ee-e682-4b1b-8a4c-781eeb77774e` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 109 | [3d55b94](https://github.com/abdulhameed-developer/filecompresser/commit/3d55b941d2643c7a7697c26e91f8d1a09abcbaf8) | `e1998aac-14d5-49c5-97fd-d8fc5ebe9c3a` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 116 | [52cc720](https://github.com/abdulhameed-developer/filecompresser/commit/52cc7201c6dbbb1a3c4df4f034f525cfb625a03c) | `458b55f5-1e20-4fa2-b578-8064b4d2cde4` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 122 | [b6a87b0](https://github.com/abdulhameed-developer/filecompresser/commit/b6a87b00241511d0d5d95aa25dc14630f2276b3f) | `37a9ca21-7c8a-4702-b33c-39045c0daf0e` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 127 | [1b68467](https://github.com/abdulhameed-developer/filecompresser/commit/1b6846742f319da8c7dcf1c8d06e012599769183) | `9a2b5f3f-5f70-4f54-a87e-a2db9f89d176` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 134 | [998ea5d](https://github.com/abdulhameed-developer/filecompresser/commit/998ea5dd8511ab753b4ae5698290cddfd30f7b1e) | `b9024fde-32fb-44d5-bf67-f11858021869` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 145 | [439ba3d](https://github.com/abdulhameed-developer/filecompresser/commit/439ba3d50fcb2c05723b34c16c64f126ceb837d0) | `101d6111-1e83-4b28-9eea-950f3453161d` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 149 | [9c9f781](https://github.com/abdulhameed-developer/filecompresser/commit/9c9f781acf60b06820955255bd190cab45498abc) | `5a0303e3-cdd9-478c-a626-e300268f07df` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 151 | [83a6227](https://github.com/abdulhameed-developer/filecompresser/commit/83a62274b213b547b555d582525945decc7f8934) | `1d8873dc-ce85-48c5-9cff-4cdda9a8d31d` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 158 | [a9ff4f4](https://github.com/abdulhameed-developer/filecompresser/commit/a9ff4f442d0e40a71ce86c6f47fa87b8e11302a5) | `1c688c8e-71f6-4432-88ae-5f94c66ccf4c` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 163 | [ead8ac6](https://github.com/abdulhameed-developer/filecompresser/commit/ead8ac6da4e0b7b572f75b6ddafafded995c6d69) | `486842e4-4a44-4067-be51-dd850be0ac71` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 173 | [7f6ae70](https://github.com/abdulhameed-developer/filecompresser/commit/7f6ae7025c02f0fdafb0d304c3cfb6e155466a3b) | `e3441998-10c8-4b68-a7c5-0a733d76cb83` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 175 | [0b2c935](https://github.com/abdulhameed-developer/filecompresser/commit/0b2c9350d058a72c28ddb56eace000406ad29488) | `36553451-6b76-4066-81b0-0ceace33a201` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 177 | [50a48d5](https://github.com/abdulhameed-developer/filecompresser/commit/50a48d50c0807a2978fccf1fc2a59543a8d842ba) | `1ba77eb6-ba7e-482f-9b91-47ee6af882b2` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 183 | [9f514c8](https://github.com/abdulhameed-developer/filecompresser/commit/9f514c8712b4341952ef859e8d16b03dcd9ab98a) | `51a3e948-13d0-4c7a-a573-7df198734212` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 188 | [1609322](https://github.com/abdulhameed-developer/filecompresser/commit/1609322d58d0fe468a640edf8b89f1097bb7e98b) | `31049384-d3fb-4018-ac96-b0864ba03683` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 196 | [ae56cd8](https://github.com/abdulhameed-developer/filecompresser/commit/ae56cd80d173f818f0e40703767fcb8648b02d83) | `240ce8c6-9d1e-465e-b414-46137d95205e` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 199 | [05d60d7](https://github.com/abdulhameed-developer/filecompresser/commit/05d60d7405bf7ec448f33416d1fecaee8f19bb0f) | `03c10463-95d2-4cdd-a2a3-24ceed13e2a3` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 202 | [c6daecc](https://github.com/abdulhameed-developer/filecompresser/commit/c6daeccb3610bc0a863355cbbc2a067bded1a99a) | `0f449615-2433-4a25-8680-828bd8621164` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 208 | [4d7a798](https://github.com/abdulhameed-developer/filecompresser/commit/4d7a798f377c9f86c2a03509759fa61a94b7bde9) | `759e33e0-3913-4eb1-9439-dbfb4a7d8a43` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 210 | [1a7fc6e](https://github.com/abdulhameed-developer/filecompresser/commit/1a7fc6ecf746b9bcdc07897e3eb7dd21008d3351) | `f2ac7c60-ae1b-4208-88f8-c972c70411ca` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 211 | [4ce48ed](https://github.com/abdulhameed-developer/filecompresser/commit/4ce48ed0d735a8932177598c769642ecbef5d40e) | `551a91b0-8669-4282-b624-9ddcecd10682` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 217 | [4c95ea9](https://github.com/abdulhameed-developer/filecompresser/commit/4c95ea92f0394898aa984e47e1be002370cb3f5e) | `baf89fc7-2acf-4ff7-a643-278161754d27` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 222 | [8ddf4ae](https://github.com/abdulhameed-developer/filecompresser/commit/8ddf4aed8396c46ad5a1f9a0e6b2983d4c820fc1) | `f1c871ac-5622-4be4-b6c3-7f0f235f6d1b` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 223 | [dde7d15](https://github.com/abdulhameed-developer/filecompresser/commit/dde7d158ec80779fd27b1d92e57942d1471b4fd8) | `cb5383ea-222a-45b8-a68f-3a7a344bbfbd` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| 227 | [42fc316](https://github.com/abdulhameed-developer/filecompresser/commit/42fc31652389a43b044a7639a305ab5d26aec474) | `6bb78206-49ab-41b1-b9c3-1e70ccf4231c` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[1].q: expected non-empty text |
| 232 | [9795d0a](https://github.com/abdulhameed-developer/filecompresser/commit/9795d0a4a80c9ae0871bd3ae4a6f66733613f465) | `4d4dabe3-4e25-4057-bba4-3b63cd7d4d6b` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.sections[13].heading: expected non-empty text |
| 238 | [b5898d3](https://github.com/abdulhameed-developer/filecompresser/commit/b5898d3558cd51b73a85416ece2f8832da6df143) | `ee4844c4-a2e0-4532-89f2-ec8cae2d9e49` | Visited | CMS_INVALID_CONTENT | tool/jpg-compressor.sections[7].heading: expected non-empty text |
| 257 | [436ada8](https://github.com/abdulhameed-developer/filecompresser/commit/436ada828ee317e9cd93f36b7b4842e5c0fdfef9) | `c52f0c52-b5dc-4860-9b3c-bbf6d5374720` | Visited | TINA_SCHEMA_CLOUD_MISMATCH | The Tina cloud-schema check rejected a mismatch between local and remote indexed schema. This is the explicit failure, not the incidental Node version printed by a child process. |
| 258 | [b7a2f04](https://github.com/abdulhameed-developer/filecompresser/commit/b7a2f046b06799cfcc82319b20a87018ff90f8f0) | `978a8c09-36d9-45ee-884f-d1cb79044496` | Visited | ESLINT_UNUSED_SOURCE | 163:10  error  'optionalDimension' is defined but never used. Allowed unused vars must match /^_/u  @typescript-eslint/no-unused-vars |
| 260 | [2b7336c](https://github.com/abdulhameed-developer/filecompresser/commit/2b7336c7e011fb4996738b3cd3c0cb2e39095bc1) | `de785f82-7877-4ae0-9f15-05a025cd8d88` | Visited | CMS_INVALID_CONTENT | homepage.links[0].label: expected non-empty text |
| 264 | [dea6da0](https://github.com/abdulhameed-developer/filecompresser/commit/dea6da04dfb574299e5eff0f403e26df2feebc16) | `7ba4eb1a-d1d1-49ed-8661-4d6d0e67e641` | Visited | CMS_INVALID_CONTENT | tool/image-compressor.faq[2].q: expected non-empty text |
| 268 | [2eef641](https://github.com/abdulhameed-developer/filecompresser/commit/2eef64189a6c57ba0da93952c5f65b17f76214df) | `50780e7f-7115-40dd-9674-7fc75be9ad8a` | Visited | CMS_INVALID_CONTENT | homepage.links[0].label: expected non-empty text |
| 269 | [80b2cb4](https://github.com/abdulhameed-developer/filecompresser/commit/80b2cb4d61cfad85e66dbd04e786180283d4c29b) | `8104b0eb-1be2-4bae-b27d-e8df0d84e6ea` | Visited | CMS_INVALID_CONTENT | tool/image-compressor.sections[13].heading: expected non-empty text |
| 272 | [3ebc8b1](https://github.com/abdulhameed-developer/filecompresser/commit/3ebc8b1b58b0c29f69806489ee036838a276b51b) | `d599637c-8d4c-436f-b6f1-381de7b7ddea` | Visited | CMS_INVALID_CONTENT | tool/image-compressor.sections[10].heading: expected non-empty text |
| 277 | [007f3ea](https://github.com/abdulhameed-developer/filecompresser/commit/007f3ea752eb157f2bcb1afa149391901061794f) | `2627894a-7f57-4a10-85fc-802cb555b73f` | Visited | CMS_INVALID_CONTENT | tool/image-compressor.sections[5].heading: expected non-empty text |
| 282 | [880d2ee](https://github.com/abdulhameed-developer/filecompresser/commit/880d2ee8baf0c775ba9b5186215bd1a6a2ac8093) | `342bb6d4-560e-44aa-992e-5ae7a4e91ddb` | Visited | CMS_INVALID_CONTENT | homepage.links[0].label: expected non-empty text |
| 283 | [58c4392](https://github.com/abdulhameed-developer/filecompresser/commit/58c4392cee29b4f9c0c2803accf10d9b4d523a62) | `0f583c0b-5602-4d0e-852f-8f549eedfaaf` | Visited | CMS_INVALID_CONTENT | homepage.links[0].label: expected non-empty text |
| 284 | [6888f00](https://github.com/abdulhameed-developer/filecompresser/commit/6888f009108c742f30aeb57e805e5dff93527b44) | `3ba0b5ae-1bac-48bd-864f-309417bd163f` | Visited | CMS_INVALID_CONTENT | homepage.links[0].label: expected non-empty text |
| 290 | [99031ce](https://github.com/abdulhameed-developer/filecompresser/commit/99031cef5d16b6159a6f07e59e358a4e6242a93d) | `54edd9b4-abca-420f-b816-1686986fb55f` | Visited | CMS_INVALID_CONTENT | homepage.links[0].label: expected non-empty text |
| 294 | [16671e7](https://github.com/abdulhameed-developer/filecompresser/commit/16671e7ee26de078cef8da6959d790b435204989) | `c66475cb-15a5-4e9a-90fb-cb59fc3446ae` | Visited | CMS_INVALID_CONTENT | tool/compress.sections[9].heading: expected non-empty text |
| 296 | [ba8ff67](https://github.com/abdulhameed-developer/filecompresser/commit/ba8ff67a4401f0e3046c72a95e9e787e8a6b278a) | `ccfd0bed-a4f3-46b2-843b-d126f3155eb0` | Visited | CMS_INVALID_CONTENT | tool/compress.sections[8].heading: expected non-empty text |
| 301 | [5e9021b](https://github.com/abdulhameed-developer/filecompresser/commit/5e9021b498af55ae4ddd5d9cd3e849df12f0b097) | `90f29a67-c899-4a03-960b-e6eaad063400` | Visited | CMS_INVALID_CONTENT | tool/compress.sections[3].heading: expected non-empty text |
| 304 | [cda7912](https://github.com/abdulhameed-developer/filecompresser/commit/cda7912bd6ef12c14f8218a2b0acb2b88c4d7e7f) | `0b04528e-c4b0-4938-9d1c-8ec90e9fc669` | Visited | CMS_INVALID_CONTENT | homepage.links[0].label: expected non-empty text |
| 305 | [e5863f9](https://github.com/abdulhameed-developer/filecompresser/commit/e5863f9c164fe239a21370020bee1c72d989867d) | `68c4ca61-3fbb-4fc6-9d92-0b20c8a64432` | Visited | CMS_INVALID_CONTENT | homepage.links[0].label: expected non-empty text |
| 306 | [83f8a1e](https://github.com/abdulhameed-developer/filecompresser/commit/83f8a1e2babd5d434d633ca0cf042fcc34fcd129) | `f7186a0d-d3be-45ab-9c2f-b4077aa58758` | Visited | CMS_INVALID_CONTENT | homepage.faq[6].q: expected non-empty text |
| 308 | [e6b3b7f](https://github.com/abdulhameed-developer/filecompresser/commit/e6b3b7fded39aef14c7a2913c28045143af1d077) | `66a4d584-ae3e-42e7-8902-6dec52021d87` | Visited | CMS_INVALID_CONTENT | homepage.links[0].label: expected non-empty text |
| 313 | [07186c7](https://github.com/abdulhameed-developer/filecompresser/commit/07186c786c86fa0fd41fd2352e07855fbd237c52) | `f5db8476-d5e3-40c1-a78f-8c416e022336` | Visited | CMS_INVALID_CONTENT | homepage.sections[11].heading: expected non-empty text |
| 315 | [fc9874f](https://github.com/abdulhameed-developer/filecompresser/commit/fc9874f38e381cbf81188fb6abfbf3d01db604cc) | `2f09ce01-2caa-4587-9562-ffb21eb8c7b5` | Visited | CMS_INVALID_CONTENT | homepage.sections[9].heading: expected non-empty text |
| 320 | [e4e0a1c](https://github.com/abdulhameed-developer/filecompresser/commit/e4e0a1cc46880b2d0ba72df2e1d9eb28e8793354) | `387f12fd-bec4-47fc-afa5-829d7d59113d` | Visited | CMS_INVALID_CONTENT | homepage.links[0].label: expected non-empty text |
| 384 | [36663a2](https://github.com/abdulhameed-developer/filecompresser/commit/36663a2acb0821537de236a14ad24866a6e62efa) | `4466b256-f438-41aa-bc59-8702a6e4c8bd` | Visited | EXPLICIT_EXIT_1_BUILD_COMMAND | The configured build command was literally exit 1. Dependency installation completed; the command intentionally returned failure. Its historical configuration intent is not inferred. |
| 385 | [8834c97](https://github.com/abdulhameed-developer/filecompresser/commit/8834c97516c24b930c9d5d1c7cba8141661612b1) | `253eff2d-8e32-42c4-9894-0f9f7619b738` | Visited | EXPLICIT_EXIT_1_BUILD_COMMAND | The configured build command was literally exit 1. Dependency installation completed; the command intentionally returned failure. Its historical configuration intent is not inferred. |
| 386 | [a45ea2b](https://github.com/abdulhameed-developer/filecompresser/commit/a45ea2b45c495430513c46920920803cfbdde593) | `d333a207-1a8b-4a74-9fbb-7471c0a423b1` | Visited | EXPLICIT_EXIT_1_BUILD_COMMAND | The configured build command was literally exit 1. Dependency installation completed; the command intentionally returned failure. Its historical configuration intent is not inferred. |
| 387 | [13574be](https://github.com/abdulhameed-developer/filecompresser/commit/13574be5abff3fc387c4515ec31770f3ce85ab08) | `4af3155e-9749-413a-ab76-5b5ce2578659` | Visited | EXPLICIT_EXIT_1_BUILD_COMMAND | The configured build command was literally exit 1. Dependency installation completed; the command intentionally returned failure. Its historical configuration intent is not inferred. |
| 388 | [7c610d8](https://github.com/abdulhameed-developer/filecompresser/commit/7c610d8d77ae2af1d8ccb032f2f527bf0969dc84) | `79bdb535-1253-454e-b1e4-bcf1123dffc2` | Visited | EXPLICIT_EXIT_1_BUILD_COMMAND | The configured build command was literally exit 1. Dependency installation completed; the command intentionally returned failure. Its historical configuration intent is not inferred. |
| 389 | [b1a604d](https://github.com/abdulhameed-developer/filecompresser/commit/b1a604d27c39da1e8f4422c576816a3ee23d0c78) | `b4c0ec9a-f2de-4803-83dc-d0b182ee0a28` | Visited | EXPLICIT_EXIT_1_BUILD_COMMAND | The configured build command was literally exit 1. Dependency installation completed; the command intentionally returned failure. Its historical configuration intent is not inferred. |
| 390 | [a5a25be](https://github.com/abdulhameed-developer/filecompresser/commit/a5a25be82dfe71b1f3cbe6327d3d20a68451e736) | `2887389a-77a1-4d0e-b3e7-bb93234d43da` | Visited | EXPLICIT_EXIT_1_BUILD_COMMAND | The configured build command was literally exit 1. Dependency installation completed; the command intentionally returned failure. Its historical configuration intent is not inferred. |

The [full sanitized 390-record inventory](evidence/2026-11-28/cloudflare-deployment-inventory.json) includes all successful and skipped records too, exact commit/deployment mapping, log hashes, inspection status and source-identity checks. Original native captures and downloaded logs stay private under `.qa-results/phase3/cloudflare/`; no collaborator email or credential is copied into the public record.

<!-- CLOUDFLARE_PHASE3_DYNAMIC_END -->

## Root-cause findings and historical corrections

All 76 failed records now have their own complete error logs and matching source/deployment identity. Six first download captures were empty; the actual built-in-browser rendered logs were recovered without a private API. The empty originals remain retained. No failure is left classified by similarity to a neighboring record.

- **67 CMS failures:** incomplete required FAQ questions, section headings or link labels. Every failure's exact field is recorded in the table and independently checked against its committed JSON snapshot. A single bad published record blocked the whole site build, including valid edits on other pages.
- **1 unused-helper lint failure:** `b7a2f04` left `optionalDimension` unused after resizing was removed. Commit `436ada8` removed that helper. This was a real source-validation failure, not a hosting outage.
- **1 Tina cloud-schema mismatch:** `436ada8` then reached Tina's cloud check, which rejected its local/remote schema mismatch (`ERR_CLOUD_CHECK_FAILED`). Commit `d653827` regenerated the Tina lock. The incidental child-process Node version printed later is not the logged root cause. Later Phase 2 connected builds passed. Phase 3 subsequently obtained its own connected-build proof for T, separately linked above; this historical failure is unchanged.
- **7 historical build-command failures:** each actual log says the configured command was literally `exit 1`. Dependency installation finished, then that command returned failure. Their historical purpose is not invented. Later observed builds use `npm run deploy:check`; no historical failure was retried or deleted to make the history look cleaner.

## Corrections and release status

New-release integration was pending when the initial history snapshot was captured. The subsequent C1 code release and genuine hosted Tina Save produced T `cbfe1207ef390e03ff566037ad0eca0ef81c0af4`; its normal Cloudflare deployment and GitHub CI succeed, and exact-source custom-domain verification passes 28 served views against 29 source records. The [preserved publication snapshot](evidence/2026-11-28/final-tina-release-verification.json) also binds 85 delivered resources on each host and 31 unchanged processing assets. These publication results do not establish final processing or performance acceptance; those outcomes remain in the [current handover](PHASE3-FINAL-HANDOVER.md). Publishing validation is strengthened at the source/CMS boundary without bypassing the guard. Automatic deployments remain enabled. No deployment history was deleted, no historical bulk retry was performed, and no DNS/TLS/HTTP3/cache/analytics settings were changed by this audit.

A release is accepted only after exact source review, local gates, GitHub checks, Cloudflare success, current-production identity and rendered custom-domain content parity. A Tina Save confirmation and an accepted push are intermediate steps.

<!-- CLOUDFLARE_GITHUB_AUDIT_START -->

## GitHub workflow correlation

The separate initial main-branch snapshot contains **335** GitHub CI runs: **20 successful**, **11 failed**, **304 canceled**. Exact source SHA correlates **336** Cloudflare records with a recorded GitHub run. Several Cloudflare records can share one source commit; these are not335 unique deployments. Cancellation and skipped-deployment counts describe different systems and are not merged into failures.

All **11/11** failed GitHub runs have their actual raw job logs captured. The initial successful CLI calls to `gh run view --log-failed` returned empty output. Those attempts are preserved; the official job metadata and job-log endpoint yielded the real logs using the existing authenticated keyring, without reading or displaying a token.

| Actual GitHub run | Source | Own raw log | Cause | Exact failing field or diagnostic |
| --- | --- | --- | --- | --- |
| [46117250170](https://github.com/abdulhameed-developer/filecompresser/actions/runs/46117250170) | b32caea | Captured | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| [46110410689](https://github.com/abdulhameed-developer/filecompresser/actions/runs/46110410689) | 4ce48ed | Captured | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| [46109683798](https://github.com/abdulhameed-developer/filecompresser/actions/runs/46109683798) | dde7d15 | Captured | CMS_INVALID_CONTENT | tool/jpg-compressor.faq[6].q: expected non-empty text |
| [45775443460](https://github.com/abdulhameed-developer/filecompresser/actions/runs/45775443460) | b7a2f04 | Captured | ESLINT_UNUSED_SOURCE | ##[error]  163:10  error  'optionalDimension' is defined but never used. Allowed unused vars must match /^_/u  @typescript-eslint/no-unused-vars |
| [45558781422](https://github.com/abdulhameed-developer/filecompresser/actions/runs/45558781422) | 2b7336c | Captured | CMS_INVALID_CONTENT | homepage.links[0].label: expected non-empty text |
| [45557357187](https://github.com/abdulhameed-developer/filecompresser/actions/runs/45557357187) | 880d2ee | Captured | CMS_INVALID_CONTENT | homepage.links[0].label: expected non-empty text |
| [45556881295](https://github.com/abdulhameed-developer/filecompresser/actions/runs/45556881295) | 6888f00 | Captured | CMS_INVALID_CONTENT | homepage.links[0].label: expected non-empty text |
| [45555795491](https://github.com/abdulhameed-developer/filecompresser/actions/runs/45555795491) | cda7912 | Captured | CMS_INVALID_CONTENT | homepage.links[0].label: expected non-empty text |
| [45555211712](https://github.com/abdulhameed-developer/filecompresser/actions/runs/45555211712) | e5863f9 | Captured | CMS_INVALID_CONTENT | homepage.links[0].label: expected non-empty text |
| [45554971505](https://github.com/abdulhameed-developer/filecompresser/actions/runs/45554971505) | 83f8a1e | Captured | CMS_INVALID_CONTENT | homepage.faq[6].q: expected non-empty text |
| [45553832319](https://github.com/abdulhameed-developer/filecompresser/actions/runs/45553832319) | e4e0a1c | Captured | CMS_INVALID_CONTENT | homepage.links[0].label: expected non-empty text |

[Sanitized335-run evidence and all11 failure details](evidence/2026-11-28/github-workflow-audit.json) retain actual failed step names, job IDs, file hashes and conclusions. GitHub success alone is not proof of Cloudflare publication or public content parity.

<!-- CLOUDFLARE_GITHUB_AUDIT_END -->
