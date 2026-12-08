# nextjs-js: reference

Rare rules and older lessons. Generated from `kit/rules.json`; edit that file, not this one.

## Lessons
- NG01: Read every statement that Payload migrate:create generates. Strip changes outside your collections, and list that drift in the PR.
- NG02: Start Web Workers inline from a blob URL at module load, before long synchronous work. Allow blob: workers in the CSP. Chrome starts a URL worker only on a free main-thread task.
- NG03: Add a silence watchdog to WebRTC guests (about 12 s without host messages). A crashed host leaves the data channel open, and close never fires.
- NG04: Build production in a checkout with its own dependencies and env, or use the release image build as the check. Worktree builds fail on symlinked node_modules and blocked env files.
- NG05: Compose TonalDepth pages without a bare main element, and write actions as buttons. Compat styles hit a bare main, and link colour beats component classes.
- NG06: Check layouts at the real inner width; the browser pane can be narrower than requested. Test a minimum width per main area, and set the theme per check. Confirm that the pane is visible; a hidden pane freezes animations.
- NG07: Read the Meta Embedded Signup phone and account IDs from the popup message event. Request contacts and history sync right after onboarding; that window closes after 24 hours.
- NG08: Attach Playwright to an Android WebView through its Android device API, not plain CDP. Clear colour-scheme emulation before theme checks.
- NG09: Fix design-system faults in core as tokens, publish a new version, then remove the local patch from the consumer. A design fault found in one consumer (a pale dark field border) was first patched locally, so every other consumer kept the fault.
- NG10: Place a zero-specificity reset for controls inside a field wrap after the global ring rule, and pin it with a contract test. Fields showed two focus rings: the wrap ring on focus-within plus the global focus-visible ring on the bare input.
- NG11: Build consumers only from the published packages at an exact version, and vendor a snapshot only with a version file and checksums. Consumers and mockups that copied TonalDepth CSS or read files from a checkout drifted from the published packages.
- NG12: Give every state of a shadow ladder the same layer order and count, and fill unused slots with zero-alpha layers, never none. Shadow tokens with different layer counts snap instead of animating between rest, hover and press.
- NG13: Keep a design-system repo to the system and its changelog, and keep program and consumer state outside it. The design-system repo collected consumer audits, briefs and prompts that named other projects.
- NG14: Put the webkit-prefixed backdrop-filter first in every component stylesheet. Lightningcss in a Vite build drops an unprefixed backdrop-filter that comes before its webkit twin, so blurred scrims render flat.
- NG15: Delete .next/types and .next/dev/types before the typecheck that follows a merge which removes routes. After a unit deletes routes, tsc fails on stale .next/types and .next/dev/types that still import the removed pages.
- NG16: When remapping content ids, compare step counts and labels per page and show a screenshot before merging. Swapping a short demo for a longer one broke a layout sized for few steps and put a journey under the wrong label.
- NG17: When a form moves, close its old API route (410) and grep for callers first. Bots kept posting to a form API route after its page moved to another backend.
- NG18: Time key gaps by the key event timestamp and drop a split burst. Check every flaky-test fix for a product cause. A flaky scanner test hid a real bug: gaps timed at handler time split fast scans on a busy app and rang up the wrong item.
- NG19: Opt React-owned rows out of the script. Load each phone screen many times and count page errors. A script that moves overflowing rows before React hydrates breaks hydration, only on phones and only on some loads.
- NG20: Allow that single URL value in the wording guard with a comment, and test the link's parameters against an allow-list. LinkedIn's add-to-profile link needs a fixed task code that contains a banned word, so the wording guard flagged it and the unit split the string to dodge it.
- NG21: After a dependency upgrade, delete the Next build folder and build with content in the database before reporting a pass. A passing Next build can hide broken pages: cached empty database results from an earlier build skip their prerender.
- NG22: Set test.execArgv --no-experimental-webstorage and test.server.deps.inline for @mithtech-bengaluru. Vitest on Node 26 shadows jsdom localStorage and fails TonalDepth extensionless ESM imports.
- NG23: Add td-root to the body class and use the filled variant for the one primary action per page. TonalDepth styles text and links only under a td-root ancestor, and its papaya button is the filled variant, not primary.
- NG24: Build type-coloured pills from the core badge plus the soft and soft-text tokens, and check colours on the built page, not in the component. On mith.tech the TonalDepth React Badge brand and accent variants render neutral, because site sheets restyle those badge classes inside main.
- NG25: End camera-only modes at every entry point that takes the camera. Test by clicking the real buttons in sequence, not debug hooks. A camera-only 3D view mode stayed on when a ride or journey took the camera. Two cameras fought and the scene drew from inside the planet.
- NG26: Measure every element's right edge against the viewport, give single-column grids a shrinkable track, and paint all sections before full-page shots. A page-level overflow check can pass while one grid column spills past a phone viewport, and lazily painted sections screenshot blank.
