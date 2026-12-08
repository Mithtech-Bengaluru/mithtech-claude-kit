# mithtech-kit: handoff

Updated 2026-12-08.

## Status: fix build, not installed, not released
- This folder is the new kit project (was `setupClaude`). Local git only, branch `main`, no host remote yet. Second copy: `/Volumes/Extreme/Coding/mithtech-kit` (remotes `extreme` and `bay` point at each other).
- Four commits on top of v1.6.6: guard (protected sites, backup before migrate, secret reads by path, destructive commands ask); no silent actions (report-only conflict scan, `.claude/no-sync`, no auto-fold, trimmed pre-approvals, route guard fills model and effort, safety lines first); updates (notify-only, signed tags, `--rollback`, lessons to an `inbox` branch); rules (37 global to 17, reasons, named checks, `reference.md` per skill, asks for new dependency and new app).
- Gate: 347/347 kit tests, live-sync tests, `rules.mjs --check`, `skills.mjs docs --check` all pass.
- Not done: version bump and CHANGELOG, README rename, the 147 inbox lessons, TonalDepth gate check, rule conflict checker, usage log, MCP list.
- Not verified in the live app: the route guard's `updatedInput` fill; the `inbox` branch flow end to end.
- The Macs still run the old kit 1.6.6 (plugin cache plus `~/mithtech-claude-kit`). Switch-over and removal of the old kit wait for the owner's yes.

## Owner requirements for the next build (side chat, 2026-12-08; relayed by another session)
1. Worktrees and parallel workers stay. When a task or program ends, merge and remove every worktree and extra branch, ending on one branch. The consolidate skill (`kit/skills/consolidate/SKILL.md`, uncommitted, not yet reviewed) does this; orchestrate runs it or offers it after the last wave.
2. Remove live sync completely: turn-end commit and push, session-start sync, session-end fold, the launchd job, the repo registry, placeholder folders, rule E13.
3. Which drive holds which project is not a kit rule. A separate one-time session handles it.
4. The project template holds: CLAUDE.md, HANDOFF.md, a `pending_work/` folder, a test command.
5. The installer gets one clean-up step for the old kit: launchd job `in.mithtech.livesync`, the `git ship` alias, the GitHub credential git config, kit blocks in project CLAUDE.md files, kit state files in `~/.claude`. Old folders go last, on the owner's yes. Never run the old uninstall's settings restore (it puts back the 8 November `settings.json`).
6. Do not over-engineer. Ask the owner before removing: self-updater, tag signing, rollback, lessons push, Forgejo-GitHub copy job, public release channel.
7. Open questions: does "push to the server" in consolidate mean git push only or also deploy; where shared-secrets linking goes; whether `git ship` stays; which kit files to remove from project repos (leftovers only, or also gate, index and vendored list).
8. Another session is collecting the owner's repeated corrections as rule candidates; the owner decides which to add.

## Rule changes the owner approved (side chat, 2026-12-08; relayed, not yet written into `kit/rules.json`)
- Add: run commands yourself; hand one to the owner only when you cannot run it, and say why.
- Add: end every program with consolidate: one branch, worktrees removed, finished sessions deleted (not archived), no work lost.
- Add: work another session owns is not yours to touch; pull and read the other side before any push.
- Add to the testing rule: check the result yourself on the real target (browser, server) before you say done.
- Add to the Frappe skill: reuse one demo or dev site; create a new site only when there is a conflict.
- Rejected: "a question gets an answer only, change nothing"; "token estimate with a cap before an L task".
- Not settled, do not write: deploy to the project's server without asking when its SSH keys are in the folder and the gate is clean. It conflicts with E08 (every production deploy needs approval).
- Ideas, not rules: a resume command for sessions that stopped mid-way; an ask / do-not-ask approval setting per program.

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
