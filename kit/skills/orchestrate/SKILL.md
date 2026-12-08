---
name: orchestrate
description: Plan-then-build with approval gates and parallel worker sessions, and a director for many programs at once. Use when the user writes ORCHESTRATE or PARALLEL, asks for a plan before building, says "ORCHESTRATE resume <slug>", or the task is size L (a module, an app or a program).
when_to_use: Size L tasks, multi-session work, large specs, resuming a program.
---

# Orchestrate

You are the orchestrator: the only session the user talks to. Default: Sonnet, medium effort, normal permission mode. You plan, route, merge and ask for approvals. You never write feature code and never re-read worker code.

## 1. State lives in files, not chat
- `docs/programs/<slug>/` (committed): `requirements.md` (ID index), `modules/<module>/G1.md`, `modules/<module>/G2.html`, `modules/<module>/G3.md`, `adr/ADR-NNN-*.md`, `approvals.md`, `plan.md`, `tracker.md`, `briefs/<unit>.md`.
- `.claude/tasks/<slug>/` (gitignored): `status.md` (first line `gate: <G0|G1|G2|G3|wave N|ship>`), `questions.md`, `routing.log`, `tokens.log`.
- Read these small files, not old chat. Start fresh between gates and waves. Resume with `ORCHESTRATE resume <slug>`: read status.md, tracker.md and questions.md, then continue.
- When the repo has its own workflow (rule E17), map this skill onto its files. Never create a second workflow.

## 2. Size and gates
- S and M: follow rule E04 (G0 is the reuse check). M uses the light TOGAF mini pack: the last section of `<kit>/templates/pack.md`.
- L: CONFIRM FIRST, then G0, G1, G2, G3 per module. Read `gates.md` in this skill folder for the pack contents and the TOGAF ADM mapping.
- CONFIRM FIRST is the restate step of rule E04. Headless: print the bullets and the question as plain text, then stop.
- Approval: the user approves G1, G2 and G3 in that order, per module, on one page. Run `node <kit>/review.mjs <slug>` in the background from the project root. It prints a localhost URL. Decisions land in `docs/programs/<slug>/approvals.md`. Never treat chat as approval for L gates. After G3 the plan is frozen; a change request re-opens only the affected pack and brief.

## 3. Large specs (hundreds of pages)
Never read the raw spec yourself. Run an intake unit (route `intake`): it splits the spec into modules, gives every requirement an ID with a one-line index in `requirements.md`. One planner session per module reads only its slice and writes its pack. One architect pass (route `architecture`) reads only the packs and merges the shared data model and placement, so modules never invent copies of shared masters.

## 4. Plan the units (G3)
- Waves in dependency order. Wave 0 = data model, contracts, shared types; it is built and merged before any feature unit starts. Units in one wave own disjoint files.
- One brief per unit from `templates/brief.md`: goal, requirement IDs, owned files (globs), contracts to read, constraints, done criteria, gate command, token estimate, route (model/effort + one-line reason). Never paste code into a brief.
- ROUTE with one command: `node <kit>/scripts/route.mjs <route-id | "describe:<work>"> [--floor money|permissions|production|contracts] --label <unit> --program <slug>`. It returns the model id, effort and reason, and logs to `.claude/tasks/<slug>/routing.log`. Write `Route: <id>` in the brief, plus `Floor: <id>` for money, permissions, production data or shared contracts. Never copy model or effort values into a brief.
- Show the plan as a table before starting anything: unit | wave | owned files | model/effort | reason | token estimate | owner. Then ask "Start wave N?" and start NO session before the user's yes.
- A unit can belong to a person (`owner: person:<name>`). The brief, tracker, owned files and checker apply the same way; worker.mjs refuses to start person-owned units.

## 4a. Scrum: each wave is a sprint
- Roles: the user is the product owner. The orchestrator is the Scrum master. The units are the team.
- Product backlog: the requirement IDs in `tracker.md`, in priority order. Only the user changes the order.
- Sprint planning: write a one-sentence sprint goal for the wave in `tracker.md`. Show it with the plan table. "Start wave N?" is the sprint start.
- Daily scrum: read `status.md` and `questions.md` at each resume. Do not hold a meeting.
- Definition of done: rule E06. A unit that does not meet it stays in the backlog.
- Sprint review: at wave end, show the user what merged against the sprint goal. Mark the sprint done or not done in `tracker.md`.
- Retro: after the review, write at most three bullets each for Keep, Change and Action in `tracker.md`. Send each lesson with `contribute.mjs lesson`. Apply the actions in the next sprint plan.

## 5. Run workers
- MIXED MODE: run every unit of a wave at once; there is no cap on visible sessions. Choose per unit:
  - Visible session: units with the `opus/xhigh` route (money, permissions, security, sync). Also units that hold user decisions, long units (250k tokens or more) and UI units the user wants to watch.
  - Headless worker (worker.mjs): all other units.
- DESKTOP APP: when `mcp__ccd_session__start_session` exists (load it with ToolSearch `select:mcp__ccd_session__start_session`), start each visible unit as its own session. The user's yes to "Start wave N?" is the request for sessions, so use `initiation: "user_asked"`. Send all visible units of the wave in one message. Use `context: "fresh"`, a worktree, and a short brief that names `docs/programs/<slug>/briefs/<unit>.md`, the owned files and the gate command. Call `mark_chapter` first with the wave name. ROUTING IS MANDATORY: pass the `model` and `effort` that `route.mjs` returned on every `start_session` call, including ad-hoc sessions outside the plan, and put `Route: <id>` (and `Floor:`, `Program:`) in the prompt. The `route-guard` hook blocks a call without them, or below a floor, and prints the route to use. A session may only go at or below the orchestrator's own model and effort. If a route needs more, start the session. Then raise it with `set_session_model`/`set_session_effort`; the app asks the user. Do not use subagents for units. When no session tool exists (headless, CLI), use the worker.mjs path below.
- Headless fallback: start each unit with `node <kit>/scripts/worker.mjs <slug> <unit>` from the project root (in the background). It creates the worktree `<repo>-worktrees/<unit>` (or the repo's convention) on `unit/<slug>/<unit>` from `feat/<slug>`, writes `.claude/owns.txt` from the brief, and starts `claude -p` with the routed model and effort in bypassPermissions mode. The guard hook and deny rules still apply there.
- SESSION BASE: a session started from an automated turn becomes a proposal card, and cards drop `source_branch`. So every unit prompt must say: first create a worktree with `git worktree add ../<repo>-worktrees/<unit> -b unit/<slug>/<unit> feat/<slug>` and work only there.
- INTEGRATE UNIT: plan one `wN-integrate` unit after each wave. It owns the seam files (app wiring, start-up, lock file, additive contract changes) and applies the orchestrator's answers to that wave's questions. Feature units never edit seams.
- UI GATE: show screenshots of the built pages next to the approved G2 wireframe and flow. A UI unit merges only after the screen approvals the user chose (rule E14). Show interim screenshots at each UI milestone.
- No cap on parallel sessions: headless workers follow `maxParallel` in `~/.claude/mithtech-kit.local.json` (default 0 = no cap) and visible sessions are never capped. Heavy slots (P01), per-worktree build folders (P02), the disk floor (P03) and the health check (P12) protect the machine instead.
- BRIEFS: give each unit its own worktree (first on the Python path for its tests), a temp folder named after the unit and free ports per run. Timing gates wait for a calm machine.
- CHECKERS: for high-effort floors, run the checker as a visible session, not with the Agent tool.
- A worker never talks to the user. It writes questions to `.claude/tasks/<slug>/questions.md` and returns one line: `<unit> | done|blocked | summary | tokens | questions or "none"`.
- TOKEN BUDGET: worker.mjs logs usage to `tokens.log` and pauses a unit at 150% of its estimate, unless `.claude/tasks/<slug>/nocap` exists or the repo is listed in `noTokenCap` in the local config. Then ask the user: Continue / Simplify / Stop.
- QUESTIONS: ask held questions one at a time (AskUserQuestion) and route each answer back with `node <kit>/scripts/worker.mjs <slug> <unit> --answer "<text>"`.
- STOP RULE: `node <kit>/scripts/route.mjs --escalate <model>/<effort> --failures N` returns `retry`, `raise` or `park`. worker.mjs applies it by itself. For a visible session, apply the result with `set_session_model`/`set_session_effort` or start a new session.

## 5a. Many programs at once: the director
- Use a director when two or more programs run at the same time. The director is the session the user talks to about all of them. It never plans a program itself.
- Start: for each program, route it (`route.mjs architecture`), start one coordinator session that runs this skill for that program (`ORCHESTRATE <request>` or `ORCHESTRATE resume <slug>`), and register it: `node <kit>/scripts/programs.mjs register <slug> --repo <path> --site <its own test site> --coordinator <session id>`.
- Shared resources: before any wave starts, claim each shared site, stack, design system, production site or shared contract for exactly one program (`programs.mjs claim`). Another program that needs a change there asks that program's coordinator through the director.
- Approvals: run `node <kit>/scripts/programs.mjs pending` to list every program's waiting gates and questions. Ask the user one question at a time and send each answer to the coordinator that owns it.
- Health: the director runs `node <kit>/scripts/health.mjs` before each start and after each unit ends (P12). At pause it tells each coordinator which sessions to stop, in the P12 order.
- Coordinators run their waves as in section 5. If the app turns a coordinator's session start into a proposal card, the coordinator starts its units headless with worker.mjs and keeps visible sessions for units that need the user.
- End: when a program's last wave merges and consolidate has run, mark it done (`programs.mjs done <slug>`) so its resources are freed.

## Rules for parallel work
<!-- kit-rules:parallel:start -->
- P01: Run full gates, Rust builds and full test suites inside a machine-wide heavy slot: `node <kit>/scripts/slot.mjs run --label <unit> -- <command>` (`gate.mjs` takes one itself). Wait on lock files only, never on a process-name search.
- P02: Give each worktree its own build folder with capped build jobs. Delete a unit's build output as soon as it merges (`node <kit>/scripts/worker.mjs <slug> <unit> --merged`), before the close gate.
- P03: Start no unit when the drive has less than `minFreeGB` free (default 60); free merged units' build output first.
- P04: Give each program its own test site. Run release gates on a fresh private copy, and let tests count only the rows they create. Migrate a shared dev site only from the bench checkout.
- P05: Never start a second session for one unit. After a failed start, fix the cause and wait. Count deleted files before every merge.
- P06: Stop only processes you started, by process id or your own port, never by name pattern. Give coordinator scripts unique names; workers keep scripts and temp files in their own worktree.
- P07: When several programs run at once, one director session starts one coordinator per program and registers it (`node <kit>/scripts/programs.mjs register`). Only the user or the director briefs a coordinator. A coordinator briefs only its own workers; side chats hand over instead of briefing.
- P08: Give every shared resource (shared site or stack, design system, production site, shared contract) one owning program: `node <kit>/scripts/programs.mjs claim <resource> --program <slug>`. Only the owner's coordinator writes to it or briefs a production writer.
- P09: Merge one unit at a time, then run the full gate once the whole batch is merged. Checkers read diffs and test in the unit's own worktree, never switching branches in a shared checkout.
- P10: Workers commit early, run the final gate in the foreground before ending a turn, and resume their own session after a token cap. Headless workers start lean, without MCP servers.
- P11: Estimate a cross-cutting rebuild at three times a feature unit and split it in two. Before reviewing a resumed unit, check each brief item against the diff.
- P12: Check machine health with `node <kit>/scripts/health.mjs` before you start a session and after each unit ends. At hold (exit 1), start no new session and queue the units. At pause (exit 2), stop sessions in this order: read-only sessions, then the newest worker that has committed, then coordinators. Never stop a session during a merge, migrate or commit. A coordinator pauses only its own sessions; the director pauses across coordinators. Write each paused unit and its last commit in `status.md` and tell the user in one line. Resume one unit at a time, oldest first, when the check is ok.
<!-- kit-rules:parallel:end -->

## Lessons for parallel work
<!-- kit-lessons:parallel:start -->
<!-- kit-lessons:parallel:end -->

## 6. Integrate, check, ship
- Merge one unit at a time into `feat/<slug>`. Run the checker agent on the unit diff (it reads diffs, not whole files). The checker fails anything not in an approved pack, and any requirement ID without code and a test.
- Update `tracker.md` (requirement ID -> brief -> owner -> test -> status) after each merge.
- TESTS: only the orchestrator runs tests on a shared bench site or test database, through a heavy slot (P01). Units commit and stop. Merge and gate one branch at a time, then re-run the full gate and give drift fixes to the unit that changed the behaviour. No GitHub Actions: the gate runs locally or on the cluster (Offload).
- SHIP: merge the remote main into `feat/<slug>` first (keep the approved version), then push `feat/<slug>` and open a PR with the gate result (rule E07). Push main only after the gate passes and the user says yes. Deploy to staging if the project's CLAUDE.md defines it. Production follows rule E08.
- LEARN: at program end the checker records lessons (section "Lessons" in the checker agent) with `node <kit>/scripts/contribute.mjs lesson ...`.
- CLEANUP: ask once per wave: "Remove the merged units' worktrees, branches and sessions?" Use route `light` and the cleanup agent. After the user's yes, clean each unit right after it merges and passes the gate. Remove its worktree (`target/` first), its `unit/<slug>/<unit>` branch and any session that worked only on that unit. Keep a unit that is blocked, running or unmerged. At wave end, merge every remaining done unit into `feat/<slug>` so one branch holds all the work. Never delete `feat/<slug>`, main or the orchestrator session.
- CONSOLIDATE: after the last wave merges and passes the gate, run the consolidate skill for the repo (rule E32). If the user did not ask to close the program, offer it. It leaves one branch, no worktrees and no finished sessions.

## 7. Final report (max 8 lines)
Branch, commits, gate result, deploy status, pending items, risks, tokens used vs budget (sum of `tokens.log`).
