---
name: other-stack
description: Rules for Go, Flutter, Python, Tally TDL, Docker/k3s and any stack without its own skill. Use when the project is not Frappe, Medusa, Next.js/JS or Rust.
---

# other-stack

## Before building
1. Find the gate command (rule O01).
2. Read the official docs for an unfamiliar API (rule O01; route `unfamiliar`).
3. Grep the index (`.claude/index/other.txt`) and the catalogue first.

## Common gates (verify in the project)
- Go: `go vet ./...`, `go test ./...`. Flutter: `flutter analyze`, `flutter test`. Python: `ruff check`, `pytest`.

## Rules
<!-- kit-rules:other:start -->
- O01: Read the project's CLAUDE.md for its gate command; if it has none, propose one and ask. Follow the stack's official linters, and read the official docs before you use an unfamiliar API.
<!-- kit-rules:other:end -->

## Gotchas (from lessons)
<!-- kit-lessons:other:start -->
- OG14: Fixed in kit PR 21: ship now names the origin repository on every pull request call. Ship opened pull requests on the upstream fork when a repo had a second remote named upstream.
- OG15: Fixed in kit PR 21: ship now matches only real Syncthing conflict copies. Ship refused a repo because an ordinary file name contained the words sync conflict.
- OG16: Sort branch diffs into junk and real work first. Back up and drop branches that hold only junk before anyone reviews them. Most branches the other Mac pushed after the freeze held only Syncthing temp files, caches and build output.
- OG17: Verify each upload by hash and store any file that changes in base64 form. Infisical trims trailing newlines from secret values, so whole-file secrets may not round-trip.
- OG18: Build and run the linter with the same Go version that CI uses. An older Go linter release cannot read packages built by a newer Go release, so lint fails on typecheck.
- OG19: Derive arc flags from the arc centre in code, and check each glyph change with a silhouette IoU against the source. Hard-coded SVG arc flags can pick the mirror circle when the span nears 180 degrees and silently bloat a shape.
- OG20: Compare costs with switches flipped on one page, repeated and interleaved, and treat build-to-build timings under load as unproven. On a shared machine, timings taken from separate page loads differed two to three times, which led a bisect to blame the wrong merge.
- OG21: Pause shadow updates when the camera is beyond the shadow fade. Count shadow draws in each view, since counts stay exact under load. A shadow pass kept drawing never-culled objects in views with no visible shadow, and cost more GPU time than the shadow sampling.
- OG22: After moving a pixel check, view each patch and compare the smallest added defect that fails it with the old one. A moved pixel check passed with a patch that was mostly sky, so it had become weaker without failing.
- OG23: When scenery gets colliders, keep its planting off every trigger pad and run the gate line that drives through each trigger. Making scattered scenery solid in a 3D world can block triggers and paths it stands on (trees on a portal pad).
- More: 13 older lessons in `reference.md` in this skill folder (OG01, OG02, OG03, OG04, OG05, OG06, OG07, OG08, OG09, OG10, OG11, OG12, OG13). Read it when the task touches them.
<!-- kit-lessons:other:end -->
