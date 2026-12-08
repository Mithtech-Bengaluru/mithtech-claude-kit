---
name: nextjs-js
description: Rules for Next.js, Payload CMS and other JavaScript or TypeScript sites and apps. Use for any change in a web frontend, CMS or marketing site.
---

# nextjs-js

## Before building
1. Grep the index (`.claude/index/web.txt`: packages, routes, components), then apply rule E01.
2. Check `package.json` scripts for the gate (lint, typecheck, test, format).
3. Run dev servers on Offload (coding root CLAUDE.md; rule E20).

## Rules
<!-- kit-rules:nextjs:start -->
- N03: Before every pull request, run lint, typecheck and format, and pass the project's accessibility and performance checks.
- N04: Change no URL on CMS and marketing sites. Keep the SEO checks passing.
<!-- kit-rules:nextjs:end -->

## Gotchas (from lessons)
<!-- kit-lessons:nextjs:start -->
- NG27: Read the provider error body first. Trim the key, check its format, fall back to the public key, and test it. Trim and validate keys read from a credentials store. A pasted newline made IndexNow reject every URL, while the last four characters looked right.
- NG28: Assert who caused the outcome, not only that it happened. Run several seeds and compare results. A game-style test passed for the wrong reason: the target wrecked itself, so the attacker was never tested.
- NG29: Give each mode its own tuning values. Run every importing mode's test suite when a shared constant changes. Scaling a shared tuning constant changed a second mode that imports it but hard-codes related values.
- NG30: Close the transport on every in-game exit path, not only on page close. Test each exit. A WebRTC host that leaves the game but keeps its tab open leaves guests playing without a host.
- NG31: Before you swap a logo, grep the code for the old pixel ratio as well as the file name. Fixed-ratio 3D decal planes stretch when a logo file's aspect ratio changes, and a search for the file name misses them.
- NG32: Give each WebGL gate a drawn-scene check per forced tier: no GL_INVALID console lines, enough coloured pixels. Distrust unexplained speed gains. A WebGL gate passed for days on a blank planet: no check looked at the picture, and a scene that draws nothing has great speed numbers.
- NG33: Bundle the app once after linking a UI package and confirm one React copy. Dedupe in the Metro resolver or publish the package. An RN package linked by file path keeps its own React, so Metro bundles two Reacts. A Jest module map hides it and the gate passes.
- NG34: Anchor those ignore lines to the repo root, then confirm the module's native files are tracked. Expo's default ignore lines for ios and android folders, without a leading slash, also hide the native code of local Expo modules.
- NG35: Turn off redirect following for API calls, treat any redirect as a retryable error, keep an origin check as fallback. Expo 58 fetch follows redirects to other hosts and keeps custom auth headers.
- NG36: Keep the component library classes in the keep list. Check the account page and the search dialog after each prune. A CSS pruner fed by a public-page crawl strips styles from signed-in pages and click-opened UI.
- More: 26 older lessons in `reference.md` in this skill folder (NG01, NG02, NG03, NG04, NG05, NG06, NG07, NG08, NG09, NG10, NG11, NG12, NG13, NG14, NG15, NG16, NG17, NG18, NG19, NG20, NG21, NG22, NG23, NG24, NG25, NG26). Read it when the task touches them.
<!-- kit-lessons:nextjs:end -->
