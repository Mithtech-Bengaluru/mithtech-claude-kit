# Changelog

## 2.2.3
- Rule F27 (frappe-dev): before a session plans or builds on Frappe, ERPNext, HRMS or another Frappe app, it reads the current official docs, never memory. It also checks the bench for the same name (Frappe 16.60 ships Flow; our own flow apps share the name).
- `kit/scripts/frappe-docs.mjs`: `search <term>` lists same-name apps and core folders on the bench plus matching docs pages from the `llms.txt` indexes (cached 1 hour); `get <url>` prints one `.md` page with its `updated` date, once per 2 hours. No whole doc sets are read. Docs unreachable: exit 3, use the bench source.
- Frappe sessions only: the rule lives in the frappe-dev skill, so other stacks pay nothing.

## 2.2.2
- Restate (E04): before an M or L task, or any request with 3 or more points, restate every point of the request as a bullet, with no limit. Add in scope, out of scope, placement, assumptions and done when, then ask Correct / Change something. This brings back the old C01 headings.
- TOGAF: back to the old project's approach. The ADM mapping and the phase-labelled packs are for L only; the M mini pack is placement, data changes, wireframe and flow, test plan and token estimate. The 2.2.0 M TOGAF section is removed.
- Writing (C02): a text with 3 or more points is written as bullets in ASD-STE100 style (one idea per bullet, active voice, 20 words for an instruction, 25 for a description). Short answers stay plain. The 80 percent bar is removed.
- `kit/scripts/ste.mjs` is optional and out of the gate. It checks bullets only and lists the sentences to fix.
- Scrum cut to three bullets: a sprint goal per wave, done or not done at wave end, a retro of at most 3 bullets. The tracker keeps sprints, requirement status and retros.
- Tests use a fixed health reading, so a busy machine no longer fails the gate.

## 2.2.1
- Rule P12 (machine health): check health before each session start and after each unit ends. Hold: start no new session. Pause: stop sessions (read-only first, then the newest committed worker, coordinators last; never during a merge, migrate or commit). Resume one unit at a time.
- New `kit/scripts/health.mjs` (no tokens): free memory, swap, load per core and free disk; exit 0 ok, 1 hold, 2 pause. Thresholds in `health` in the local config. `worker.mjs` refuses a start at hold or pause.

## 2.2.0
- Scrum on waves: each orchestrate wave is a sprint. `tracker.md` now holds the product backlog (only the user reorders it), a sprint goal per wave, the sprint review result and a Keep / Change / Action retro at each wave end (orchestrate section 4a).
- Light TOGAF for M tasks: rule E04's mini pack covers vision, business, data owners, application placement, technology and risk, one line each. Template: the "Mini pack (size M)" section of `kit/templates/pack.md`. The full ADM stays with L in `gates.md`.
- Rule E14 (screens): ask the user which approvals to run, with a recommendation by size: S screenshots only, M wireframe and flow, L wireframe, flow and UI review. Earlier, in 2.1.0 (commit 5137fa5, not in that changelog): E14 was changed to three approvals in order (wireframe, Mermaid flow, UI review), with S tasks asked first.
- Rule C02 (writing): rules, skills, briefs and reports use ASD-STE100 style. New `kit/scripts/ste.mjs` scores sentences (at most 20 words, no passive, no banned words). The gate needs 80 percent for the rules and every skill; lessons are reported only (now 78 percent).
- Route guard: `Route: architecture.` and `Floor: money.` with a trailing full stop now resolve; before, the route was unknown and the floor was dropped. Regression tests added.

## 2.1.0
- Parallel work at scale: no cap on parallel sessions (`maxParallel` default 0). The machine is protected by heavy slots instead: `kit/scripts/slot.mjs run -- <command>` and `gate.mjs` queue full gates, Rust builds and full suites on machine-wide lock files (`heavySlots`, default 2), waiting on lock files only.
- Disk floor: `worker.mjs` refuses a new unit below `minFreeGB` (default 60). `worker.mjs <slug> <unit> --merged` deletes a merged unit's build output; workers get their own `CARGO_TARGET_DIR` and `CARGO_BUILD_JOBS=4`.
- `worker.mjs` never starts a unit that is already running. Headless workers start lean (no MCP servers, no Chrome; `leanWorkers`), about 19k start tokens instead of 54k, commit early and run the final gate in the foreground inside a slot.
- Director level: orchestrate section 5a. One director starts one coordinator per program; `kit/scripts/programs.mjs` registers programs, gives each its own test site and one owner per shared resource, and `pending` lists every program's waiting approvals and questions.
- Rules P01-P11 (Parallel work, loaded with the orchestrate skill), promoted from 22 inbox lessons.
- Lessons inbox processed: 123 stack lessons added (lessons now 152), 6 live-sync lessons dropped as obsolete; inbox empty.

## 2.0.0
- Guard: protected sites (real data) refuse every bench command; a migrate asks unless the site has a backup under 30 minutes old; secret reads are matched by file path, so ordinary searches pass; site config files are blocked; destructive git and `rm -r` ask; a new dependency or a new app asks.
- Deploys (rule E08): a deploy runs without a prompt only when the project's SSH key is in its folder and `node kit/scripts/gate.mjs` recorded a fresh pass on the current commit. Remote database and bench commands, releases and production data changes still ask.
- Live sync is removed: no turn-end commit and push, no session-start sync, no session-end fold, no launchd job, no repo registry, no placeholder folders. The installer removes the old job and its files.
- Work on `main`. Worktrees are allowed and cleaned up at the end: new consolidate skill (`/mithtech:consolidate`), run or offered by orchestrate after the last wave.
- `git ship` ships a feature branch only: PR, squash-merge, branch deleted, back on `main`. It no longer commits for you.
- Rules: 37 global rules merged to 19, each with a reason and the check that enforces it. New: E32, E33, E34, F26. Rare stack rules moved to `reference.md` in each skill.
- Fewer pre-approved commands: checkout, merge, PR writes, `npm run`, a full `bench build` and Medusa migrations prompt.
- No silent actions: the conflict scan reports only; updates notify and need `update.mjs --apply`; unsigned release tags are refused; `install.mjs --rollback` returns to the previous release.
- Lessons stay on the Mac until sent, then go to an `inbox` branch.
- The route guard fills a missing model and effort from the route.
- Project templates carry `HANDOFF.md` and `pending_work/`.

## 1.6.6
- Rule E25 also bans OS-native dropdowns: every pick-list uses the TonalDepth dropdown (Select, Combobox, DropdownMenu), never a raw `<select>`.
- Catalogue: Convers8, AdSignal, Upkeep, Bridge, Depot and Presence added; polygin retired.

## 1.6.5
- SessionEnd no longer folds a device worktree past an orchestrator's review. It keeps the worktree and branch, untouched, when live sync is paused for the repo (worktree or main checkout), the worktree has `.claude/owns.txt` (an orchestrated unit) or the new opt-out marker `.claude/no-fold`, the branch left the device prefix, or another Claude session is open in the repo (a fresh `kit-session-*` marker other than its own, in any worktree). The reason goes to the live sync log. Before, the fold pushed an unverified unit straight onto `wip`.
- Live sync never commits or pushes a linked worktree with `.claude/owns.txt` or `.claude/no-fold`.
- Live sync pushes only `wip` and a device branch that already has an upstream. A branch without the device prefix, or one whose upstream was unset, is committed but never fetched, rebased or pushed, and its upstream is no longer set again. Before, the Stop hook pushed any branch with `-u`. A new device worktree is now pushed only at the fold, or after `git push -u origin HEAD`.

## 1.6.4
- The GitHub credential helper uses `GH_TOKEN` (then `GITHUB_TOKEN`) when the environment sets one, as gh does. A job that brings its own token no longer gets the per-owner login instead.
- The installer keeps other `github.com` credential helpers. It puts the kit helper first and replaces only gh's own helper and older copies of the kit helper. 1.6.3 removed every other helper.
- Live sync keeps a partial clone working when `origin` moves. The new `origin` becomes the promisor remote with the same filter, so missing files come from the new host, not the old one.

## 1.6.3
- Live sync reaches private repos of every GitHub account logged in to gh, not only the active one. New credential helper `kit/scripts/gh-credential.mjs` picks the gh login by repo owner: the URL user, then `git config kit.<owner>.githubAccount` (for an organisation), then the owner's own login, then the active account. `install.mjs --live-sync` sets it for `https://github.com` with `useHttpPath`. Before, every private repo of a non-active account failed with "Repository not found" and went offline.

## 1.6.2
- `git ship` works with Forgejo. A non-GitHub `origin` is treated as Forgejo: the PR is opened or updated through its API and squash-merged (it retries while Forgejo is still checking mergeability). The token comes from `git credential fill` for the host, or `FORGEJO_TOKEN`. GitHub repos still use `gh`.
- Live sync follows the registry remote. When `repos.json` names a new remote for a repo (it moved, for example GitHub to Forgejo at `git.po5.in`), each Mac points `origin` at it on the next sync and keeps the old URL as remote `github` (or `old-origin`). It switches only after a fetch from the new remote works; until then the repo reports offline and pushes nowhere, so no work lands on the old, frozen remote.
- `ownerOf` reads the owner from any hosted URL (Forgejo, ssh with a port), not only GitHub.

## 1.6.1
- `git ship` opens and merges the PR on `origin`, even when the repo has an `upstream` remote.
- `git ship` blocks only real `*.sync-conflict-*` files, not file names that contain "sync-conflict".
- Interim disk sweep in the live sync job (`livesync.mjs sweep [--dry-run] [--add-root <dir>]`). Once a day it deletes cargo build targets that are over 3 days old and not in use, under the per-Mac `sweep.targetRoots`. Under 30 GB free it runs every 10 minutes with a 1-day limit. Doctor warns while a Mac has no root. Retire it when the NEXUS cleaner ships.
- Kit tests no longer leak temp folders. `MITHTECH_NO_BACKGROUND` stops the SessionStart hook from starting detached update and skill-sync children, which refilled the deleted temp folder with about 1 GB a run. The temp folder is removed on every exit path, and leftovers older than a day are removed at start.
- The cleanup agent also deletes a merged unit's own build target folder.

## 1.6.0
- `install.mjs --update-projects [--dry-run] [--adopt <CLAUDE.md>]` keeps project CLAUDE.md files current. It rewrites only the kit block (`<!-- mithtech-kit:project ... -->`), fills `{{KIT_BLOCK}}` in new files, and converts an old-template file only with `--adopt`. Each change gets a dated backup.
- It skips work in progress: uncommitted edits to the file, a merge or rebase, an open Claude session, third-party (`pull`) repos and free-form files.
- The five project templates end with the kit block placeholder.

## 1.5.0
- Rules refactor: `kit/rules.json` is the one home of every rule. Rules are grouped by concept (session start, reuse, single owner, placement, task size and approvals, screens and UI, git, secrets, databases, third-party code, testing and done, tokens, communication, then each stack). Each rule has a fixed id and, where one exists, the `check` that enforces it.
- `rules.mjs` now also generates the global CLAUDE.md template from the every-session groups. Stack rules and lessons load only with their skill. Other files (skills, gates.md, two-macs.md, README, ClaudeSetup.md, project templates, SKILLS.md, guard messages, conflicts.json) cite rule ids instead of restating rules.
- One-off gotchas moved to a `lessons` list, filed by stack. The Meta Embedded Signup and Playwright WebView lessons moved to Next.js (NG07, NG08), and the Android 17 lesson moved to Rust (RG02).
- Push-to-main block removed for everyone (guard, deny rules, conflict rule, tests). Force-push and `--all/--mirror` stay blocked. E07 now asks for the gate before a push to main. Design questions for a later control: `pending_work/push-main-block.md`.
- Contradiction resolved toward the enforced behaviour: never edit vendored code (no "unless asked"). Merged: one-question and confirm-first (C01), backups (E28), tax (B12), vendored code (E09). Dropped O04 (it only repeated the every-session rules).
- The TonalDepth path is now `<coding root>/tonaldepth`; install fills each Mac's coding root.

## 1.4.3
- Live sync: the shared root defaults to `<Syncthing "default" folder>/0000.codesync`, found per Mac from the Syncthing config (`--shared-root auto`; an explicit `--shared-root <dir>` still wins). No separate Syncthing folder is needed. Doctor shows the resolved root, checks `SHARED_ROOT` and warns when the root is not inside a Syncthing folder. Docs and Mac mini adopt steps use only the "default" folder.

## 1.4.2
- Live sync: sync commits use local time; a first push reports only new commits. Doctor checks Scalar with `scalar version`. The installer reloads the live sync job when it is not loaded. Kit gate in `.claude/gate` for `git ship`. First release shipped through live sync and `git ship`.

## 1.4.1
- Live sync: repos the job (or `register`) finds start as `off`, never `live`; a repo goes live only by `livesync.mjs register --set <path>=live` (or `newRepoMode` in the local config). Found when the first job run on an empty registry marked 82 own repos live (stopped before it touched any repo).

## 1.4.0
- Live git sync between one person's Macs (`kit/docs/two-macs.md`), opt-in per machine (`install.mjs --live-sync --shared-root <dir>`). Replaces the 1.3.0 Git Town flow and the Syncthing ignore generator (removed; git-town itself is not uninstalled).
- `scripts/livesync.mjs`: launchd job `in.mithtech.livesync` every 10 min commits idle edits on the sync branch `wip`, rebases and pushes; pauses a repo on conflict (`.git/live-sync-paused`, notification) and goes on with the rest; refuses secrets and files over 50 MB; never pushes main. Registry `<shared>/coding/repos.json` (relative paths; live / pull / off), placeholders with partial clone on demand, 30-day prune of clean pushed clones, weekly cache clean, `audit` for unpushed or uncommitted work.
- `git ship` (`scripts/ship.mjs`, plain git + gh): sync, merge main in, local gate, PR with the gate result, squash-merge, main merged back into wip.
- `scripts/secrets.mjs`: secrets in `<shared>/secrets/<repo>/`, linked into repos and kept out of git.
- Hooks: SessionStart pulls first, clones placeholders, shows paused repos; new Stop hook commits and pushes each turn and hands a conflict to Claude once; new SessionEnd hook folds a temporary device worktree into wip.
- Installer sets `CODING_ROOT` / `SHARED_ROOT` in settings and the `git ship` alias; doctor checks live sync (job, tools, registry, paused repos, Syncthing not sharing the coding folder, unpushed work, old worktrees). Rule E13 and the global CLAUDE.md line now describe live git sync.

## 1.3.0
- Two Macs, one main branch (`kit/docs/two-macs.md`): Git Town on every repo. New `kit/scripts/flow.mjs` behind the git aliases `git start <task>` (device branch `air/` or `mini/`), `git sync` and `git ship` (sync, local gate, PR with the gate result, squash-merge on GitHub, prune; never pushes main). `git flow-setup` writes the shared `git-town.toml`.
- Syncthing never syncs a git repo: `kit/scripts/stignore.mjs` writes one ignore line per repo (any depth) into a marked block in `<coding>/.stglobalignore` and keeps the user's lines. Runs from the installer, the SessionStart hook (hourly at most) and the launchd job `in.mithtech.stignore` (hourly). `--check` names repo folders that are not ignored.
- Installer: installs git-town, the aliases, the device prefix (`devicePrefix` in the local config, from the host name) and the launchd job. Doctor checks all of them, the ignore block and `git-town.toml` coverage. The local config now keeps `mainPushRepos` across reinstalls.
- Rule E13 and a TWO MACS line in the global CLAUDE.md. The guard blocks `git add`/`git commit` that would stage a `*.sync-conflict-*` file.

## 1.2.0
- Skill registry: `kit/registry/skills.json` is the master list; `SKILLS.md` (generated) says where each skill comes from and how to use it. New `skills.mjs sync|list|add|remove|docs`. Each computer installs missing skills, updates pinned commits and uninstalls skills that master dropped (daily SessionStart sync, every installer run, `--doctor` check). Removed skills go to `~/.claude/skills/.trash`; skills the kit did not install are never touched.
- First registry: founder-skill (11), rea, impeccable, fundraising-skills (10), brag (2), taste-skill, rasterless, anatomy.
- One branch: lessons and catalogue entries go to `inbox/` on main (no `inbox/<machine>` branches); `maintain.mjs` reads and clears `inbox/` on main. The `protect-main` ruleset no longer requires pull requests (deletion and force-push stay blocked).

## 1.1.1
- Installer updates a stale plugin cache even on a plain run; `--doctor` fails when the cached plugin version differs from the kit.

## 1.1.0
- GitHub Free: new rule E12 and a GITHUB FREE line in the global CLAUDE.md. No GitHub Actions or other paid features; gates run locally or on the home cluster (Offload). A conflict rule replaces memories that rely on CI.
- Display names: users see only the product name, never "Framith" or "Mithusa" (F01, M01, checker).
- 34 curated lessons from the Mac mini and MacBook Air inboxes: gotchas for Frappe, business logic, Next.js, Rust and other stacks; orchestrate rules for shared-site tests, briefs, checker sessions, landing and G0/G2 audits.
- maintain.mjs pushes main and the tag atomically.

## 1.0.2
- Routing: every session or subagent gets an explicit model and effort from `routing.json` through `scripts/route.mjs`; a `route-guard` hook blocks calls without them. It never inherits the parent setting.
- Routing: new `marketing` and `marketing-money` routes; Fable model ID is `claude-fable-5-2`.
- UI FLOW rule: any screen change needs an approved wireframe, then software flow, then UI/UX review (TonalDepth, accessibility, light and dark, mobile), with screenshots against them while building. G2 now covers all three.
- Orchestrate starts units as visible Desktop sessions.
- Model probe no longer passes `--bare`, so `claude auth login` sessions work.
- Guard: per-repo `mainPushRepos` allowlist for a plain `git push` from the protected branch; force and explicit pushes stay blocked.
- New pattern `marketing-content-tracking`; catalogue entry `framith_leadtracker`.

## 1.0.1
- Guard hook reads the command structure: quoted text and here-docs are data, so searches and commit messages that mention "git push" or "migrate" are no longer blocked. `git -C`, `cd … &&`, quoted branch names, `-uf` and `+refspec` pushes are now caught.
- Dev-site `bench migrate`, `backup` and `run-tests` are pre-approved by the hook; the wildcard `bench --site *` allow rules are removed.
- Conflict check now covers permission rules: allow rules that skip a kit "ask" (git push, publish, deploys, database restores) are removed, with a backup.
- The installer removes allow rules an older kit version added and this version dropped.

## 1.0.0
- First release.
