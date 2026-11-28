# Reproduce the archived native number-field audit

The `.mjs.txt` file is a verbatim **text evidence artifact**, not application or repository QA code. Its bytes are unchanged from the actual private harness used for the retained N/O browser runs. SHA-256: `f820c95a85536fd952c82659f9a47073b9b4a20e33866bbd94ab8a45fd624e5b`. The original private `.qa-results/phase3/ui/target-number-readability-audit-v2.mjs` and every recorded execution path remain unchanged.

The first normal Cloudflare build after evidence publication reported one `no-console` warning at line80:261 in the copied `.mjs` artifact (zero errors). The archive is now classified as text, preserving its exact executable source and ordinary logging while leaving application lint rules unchanged. [The correction record](archival-harness-classification.json) retains the original warning and subsequent whole-repository checks.

From this repository root, with the existing generated benchmark fixture/manifest, external QA browser installation and accepted immutable O preview at port3370 available, copy the artifact to a **new private** executable path:

```bash
mkdir -p .qa-results/phase3/reproduction
cp docs/evidence/2026-11-28/target-number-readability-audit-v2.mjs.txt .qa-results/phase3/reproduction/target-number-readability-audit-v2.mjs
sha256sum .qa-results/phase3/reproduction/target-number-readability-audit-v2.mjs
PW_TOOLS="$PWD/.qa-results/phase2/qa-tools" TEST_BROWSER=chromium node .qa-results/phase3/reproduction/target-number-readability-audit-v2.mjs http://127.0.0.1:3370 .qa-results/phase3/reproduction/new-chromium-run 4bba3c3c5b3dab637959431221a5491f02e6f199ad302bdb9a71852c81144ff6
```

The output directory must not already exist. Verify the copied hash before running. This command addresses the retained O export; another artifact requires its actual homepage hash and URL rather than reusing O's identity. The generated input must match the existing fixture manifest; a fresh clone without those private benchmark files or installed browsers cannot reproduce the run from the text artifact alone. Browser pairing and qualified Firefox/native scroll-anchoring limits remain in the linked evidence reports.
