# mithtech-kit: handoff

Updated 2026-12-09.

## Status: v2.2.3
- v2.2.3 (2026-12-09, owner request via the framith-unify side chat): rule F27 and `kit/scripts/frappe-docs.mjs`. Frappe sessions read the current docs (`.md` pages from the `llms.txt` indexes) and check the bench for the same name before they plan. Only the frappe-dev skill carries it.
- Context7 stays a fallback only: on a test lookup it missed the HRMS Leave Policy page, and its results carry no `updated` date.
- Not done: change-flagging for pages newer than the last read (the 1-hour cache is enough for now). Not pushed.

## Status: v2.2.2
- v2.2.2 (2026-12-08, owner decisions): restate every point of a request (E04, no bullet limit); TOGAF back to the old project's L-only approach; STE bullets for texts with 3 or more points, no 80 percent; `ste.mjs` optional; Scrum cut to three bullets.
- Overlap: program `kit-rules-v2.2` in the other clone (wave 0, targets 2.3.0) has older requirements R-08, R-11, R-12 and R-16 that these decisions replace. A note for it is in the shared side-session notes folder; it must rebase on origin/main.
- Open: health P12 read pause on this Mac at 46 percent free memory because swap went from 0 to 207 MB. The swap defaults (`swapHoldMB` 0, `swapGrowMB` 64) may be too strict for macOS.

## Status: v2.2.1
- v2.2.1 (2026-12-08): rule P12 and `kit/scripts/health.mjs` (memory, swap, load, disk; hold and pause levels); worker.mjs refuses a start at hold or pause. Asked from the framith-unify side chat.
- Not verified live: a real pause across coordinators; only the script and worker refusal are tested.
- Second remote `github-suparikoli`: private GitHub copy `suparikoli/mithtech-claude-kit` (owner, 2026-12-08). Forgejo stays the main remote; push both after a yes.

## Status: v2.2.0
- v2.2.0 (2026-12-08): Scrum sprints on orchestrate waves (backlog, sprint goal, review, retro in `tracker.md`); light TOGAF mini pack for M (E04, `pack.md`); E14 asks which screen approvals to run, recommended by size; C02 ASD-STE100 writing with `kit/scripts/ste.mjs` in the gate (80 percent); route guard strips trailing punctuation from `Route:` and `Floor:`.

## Status: v2.1.0
- v2.1.0 (2026-12-08): parallel work at scale. No session cap; heavy slots (`slot.mjs`, gate.mjs) and a disk floor protect the machine; director level with `programs.mjs`; rules P01-P11; inbox processed (123 lessons added, 22 promoted to P rules, 6 dropped). 284 kit tests pass.
- Not verified in the live app: whether a coordinator started by another session can start visible sessions itself (the app may turn them into proposal cards); orchestrate 5a falls back to headless worker.mjs. Offload is for dev servers only, so gates queue locally, not on the cluster.

## Status: v2.0.0
- This folder is the new kit project (was `setupClaude`). Local git only, branch `main`, no host remote yet. Second copy: `/Volumes/Extreme/Coding/mithtech-kit` (remotes `extreme` and `bay` point at each other).
- Built on top of v1.6.6: guard (protected sites, backup before migrate, secret reads by path, destructive commands, new dependency and new app ask); report-only conflict scan; trimmed pre-approvals; route guard fills model and effort; updates notify-only with signed tags and `--rollback`; lessons to an `inbox` branch; 18 global rules with reasons.
- Live sync is removed: no turn-end commit and push, no session-start sync, no session-end fold, no launchd job, no registry, no placeholders, no rule E13. `kit/lib/git.mjs` keeps the git, secret-name and shared-folder helpers.
- `git ship` now ships a feature branch only (PR, squash, delete branch, back to main). The secrets script still links from the shared folder.
- Owner rules added: E32 (main branch, consolidate at the end, other sessions' work), E33 (run commands yourself), E06 (check the real target), F26 (reuse one dev site).
- Owner rules from memories: E34 (built-in browser by default, Chrome for sign-ins), E17 (read decisions and pending work first), E03 (a product choice in a generic app becomes a setting).
- Open option, not added: use the lockfile's package manager, prefer pnpm. Not yet put to the owner: a framith_ app never adds Custom Fields to another framith_ app's DocType; Payload never drops or renames a select option, block or field.
- New: consolidate skill, wired into orchestrate after the last wave; project templates carry HANDOFF.md and `pending_work/`.
- The installer removes old-kit leftovers: launchd jobs, live-sync files, a marketplace entry that points at another clone, dropped permission rules. It never restores an old `settings.json`.
- Gate: kit tests, `rules.mjs --check`, `skills.mjs docs --check`, `ste.mjs --check`.

## Decided by the owner on 2026-12-08
- Rule E08 (deploy gate) is built: a deploy runs unasked with a key file in the project folder and a fresh gate pass.
- Push `main` to Forgejo `mithtech/mithtech-claude-kit`; the public GitHub mirror stays untouched.
- Replace the old kit on the Mac mini with this one, then delete the old folders.

## Waiting on the owner
- Whether to cut: self-updater, tag signing, rollback, lessons push, Forgejo-GitHub copy job, public release channel.
- Whether `git ship` stays, and where shared-secrets linking belongs.
- An npm package for the kit does not exist; publishing one needs a yes.

## Not done
- Version bump, CHANGELOG, README rewrite, TonalDepth gate check, rule conflict checker, usage log, MCP list.
- Not verified in the live app: the route guard's `updatedInput` fill; the `inbox` branch flow; the consolidate skill; the installer on a real machine.

The text below is the old handoff; names and remotes in it describe `setupClaude`.


## What it is
The source of the Mithtech Claude kit, on Forgejo: `https://git.po5.in/mithtech/mithtech-claude-kit` (since 2026-11-28; GitHub kept as remote `github`). The public release channel stays `github.com/Mithtech-Bengaluru/mithtech-claude-kit`, which every install clones to `~/mithtech-claude-kit` and updates from by release tag.

## State
- Default branch `main`. Work on `wip`. Ship with `git ship`.
- Gate: `.claude/gate` (kit tests, `rules.mjs --check`, `skills.mjs docs --check`).
- Latest release: v1.6.2 (#26). Release notes: `CHANGELOG.md`.
- Release: ship to main, then push an annotated `v*` tag to Forgejo (admins only). `maint/github-sync.sh` (launchd `in.po5.kit-github-sync` on the Air, every 15 min, Air's own gh and Forgejo logins) copies main and new tags to GitHub and brings installs' inbox entries (`contribute.mjs` pushes them to GitHub main) back to Forgejo. Fast-forward or one merge commit; never a force-push. Not in Forgejo CI: GitHub deploy keys are disabled for the org. Log: `/tmp/kit-github-sync.log`.
- Do not push to GitHub main by hand; let the sync job carry changes.

## Open work
- Doctor prints an empty scalar version line. Fix the version probe.
- The gate sometimes fails during `git ship` with an uncaught Node exception, then passes on a rerun. Find the flaky test.
- `git ship` should fail when live sync refuses a tracked file (secret or over 50 MB), instead of shipping without it.
- Registry: deleted repos come back when the other Mac still has the folder (hourly register). Add tombstones, or skip paths marked deleted.
- `git ship` trusts a stale local `origin/HEAD`. Make it refresh the remote head and check that the registry `main` exists on origin.
- Single-branch clones never fetch `origin/wip`. Make doctor detect a narrow `remote.origin.fetch` and widen it.
- `writeRegistry` accepts a folder path. Make it reject any path that does not end in `repos.json`.
- `skills.mjs docs --check` checks the installed kit (`cfg.kitPath`), not the repo it runs in, so the source gate missed a stale SKILLS.md. Make docs use the script's own repo.

## Read next
- `README.md`, `RULES.md`, `SKILLS.md`, `CHANGELOG.md`.
- Two-Mac design: `kit/docs/two-macs.md`. Original program spec: `ClaudeSetup.md` (historical).
