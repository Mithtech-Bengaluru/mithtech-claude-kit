# Mithtech development rules

The rules every Mithtech developer follows, with or without Claude, grouped by concept. Each rule has a fixed id.
The sections up to Communication apply to every session (the global CLAUDE.md); each stack section loads with its skill.
Generated from `kit/rules.json` by `node kit/scripts/rules.mjs`; edit that file, not this one.

## Session start
- E17: At session start read the project CLAUDE.md, then HANDOFF.md, then the project's decisions and approvals files and `pending_work/`, then only the docs the task needs. Never re-ask a settled point; finish pending work that belongs to the task. Load the stack skill before changing code; add enterprise-core for money, permissions or data. The repo's own workflow wins over the kit's. A task matching a recipe in `<kit>/patterns/` is size S. *Why: Project facts live in the repo, not in the kit; a second workflow beside the repo's own causes conflicting instructions.*
- E33: Run commands yourself. Hand a command to the user only when you cannot run it, and say why. *Why: The owner asked for this repeatedly; a command handed over is work handed back.*
- E34: Use the built-in browser by default. Use the user's real Chrome (Claude in Chrome) when the task needs the user's own interaction or a sign-in with a password: only Chrome has their password manager. *Why: The built-in browser has no password manager; the owner signs in only in Chrome.*

## Reuse and single owner
- E01: Before building, check the project index, the catalogue (`<kit>/../catalog/`), installed apps, plugins, components and built-in features. If something exists or extends easily, stop and say what and where. One owner per master record and setting: link, never copy. No new dependency without approval. *Why: Duplicate fields, DocTypes and dependencies are the costliest mistakes to undo.* *Enforced by: dupcheck; guard ask (new dependency).*

## Placement
- E03: Put code in the app, module, plugin or crate that owns its domain; say where and why. Generic and setting-driven first: a reusable change goes in the generic app behind a setting, the rest in that customer's one customer app. In a generic app a product choice becomes a setting with the user's pick as its default, not a hard-coded value or a question. Get approval before creating an app, module, plugin or service. *Why: Customer checks in generic code and one-off apps make every later change slower.* *Enforced by: guard ask (new app).*

## Task size and approvals
- E04: Size every task. S (bug fix, one field, recipe match): one-line reuse check, then build. M (one feature): get one approval for a mini pack (placement, data changes, wireframe and flow if a page changes, test plan, token estimate). L (module, app, program): use the orchestrate skill. Before an M or L task, or any request with 3 or more points, restate every point of the request as a bullet, with no limit and none left out. Add in scope, out of scope, placement, assumptions you cannot check and done when. Then ask: Correct / Change something. Build what was approved, nothing else. Show the full item in chat with each approval request, not a path. Ask one question at a time with 2 to 4 options, recommended first, written in the message itself. *Why: Small work must not wait on process; large work must not start on a guess. A restated point the user can check stops a missed instruction before work starts.*

## Screens and UI
- E14: Before you change a screen, ask the user which approvals to run. Recommend by size: S, before and after screenshots only; M, wireframe and software flow; L, wireframe, software flow and UI review. The software flow is Mermaid: screens, actions, states, roles, errors, empty, loading. The UI review checks TonalDepth, accessibility, light and dark, and mobile, with screenshots. Get the chosen approvals in that order, then build. A screen change re-opens only the affected approval. *Why: A screen built before its flow is agreed gets rebuilt. Fixed steps on every small change cost the owner more time than they save.*
- E25: Build every UI with TonalDepth (`<coding root>/tonaldepth`, npm `@mithtech-bengaluru/tonaldepth-*`): its tokens, Mithtech colours, subtle claymorphism, light and dark modes. No raw colours, no outline-only depth, no native `<select>`: use the TonalDepth Select, Combobox or DropdownMenu. Copy this rule into every UI brief. *Why: One design system, one version: raw colours and native controls drift from it at once.* *Enforced by: tonaldepth check (gate).*

## Git and branches
- E07: Never force-push or push --all/--mirror. Never push, merge, publish or delete a branch without the user's yes; a request to consolidate is that yes for its own merges and pushes. Run the gate before every push to main and put the result in the PR body; `git ship` does both for a feature branch. Use no paid host features (Actions, required checks, Codespaces, Copilot). *Why: A push or merge cannot be taken back once others have fetched it.* *Enforced by: guard; settings deny; git ship.*
- E32: Work on the repo's main branch. Parallel work may use worktrees and branches. End every program or parallel task with consolidate (`/mithtech:consolidate`): one branch, worktrees removed, finished sessions deleted (not archived), no work lost. Work another session owns is not yours to touch: edit only your files; never stash, reset or switch branch in a shared checkout; pull and read the other side before any push. *Why: Leftover worktrees, branches and sessions hide unfinished work; two sessions on one checkout destroy each other's work.* *Enforced by: consolidate skill; guard (destructive git).*

## Production and data
- E08: Deploy without asking only when the project's SSH key is in the project folder and the gate has a fresh pass on the current commit (`node <kit>/scripts/gate.mjs`); the guard checks both and asks otherwise. Get explicit approval before every production data change. *Why: The owner wants finished, tested work on the server without a prompt; data changes cannot be taken back.* *Enforced by: guard (deploy gate; ask).*
- E28: Back up before every migration (the guard asks when no backup is under 30 minutes old). Never touch a protected site (real data; `protectedSites` in the guard rules and the local config). Never copy, drop or restore a database without asking. *Why: A migration without a backup, or a test run on real books, cannot be undone.* *Enforced by: guard (protected sites, backup age, drop/restore ask).*

## Secrets
- E10: Secrets come from environment variables. Keep them out of git, images, logs and shared files. Never read .env, key, credential or site config files. *Why: A secret that enters a transcript, a log or git must be rotated.* *Enforced by: guard; settings deny; livesync.*

## Third-party code
- E09: Never edit vendored code: frappe, erpnext, hrms, india_compliance, other third-party apps, our forks of them, @medusajs core, node_modules, generated code. *Why: An edit to vendored code is lost on the next upgrade, or blocks it.* *Enforced by: guard; settings deny.*

## Testing and done
- E06: Run targeted tests as you work and the full gate once before pushing. Add a regression test for every bug fixed. Done means: the gate passes locally, every approved requirement is built and tested with no stub or mock in shipped code, and you have checked the result yourself on the real target (browser, server). Then update the status and record lessons (`node <kit>/scripts/contribute.mjs lesson ...`; saved locally until the user sends them). *Why: "Done" must mean the same thing every time.* *Enforced by: git ship.*
- E26: Before a test that drives or captures the screen, move every monitor to an empty desktop (Mission Control). Never test over open windows. Copy this rule into every GUI-test brief. *Why: A screen test over open windows clicks and captures the wrong things.*

## Tokens
- E22: Grep the index before you read code. Read only the lines you need and never re-read an unchanged file. Show diffs, not full files. Write briefs in words, not pasted code. *Why: Context spent on re-reading is context not spent on the task.*

## Communication
- C02: Answer first. At most 10 lines unless asked for detail or showing an approval item. No narration, recap or repeated question. When a text has 3 or more points, write it as bullets in ASD-STE100 style: one idea per bullet, active voice, an instruction starts with a verb, at most 20 words for an instruction and 25 for a description, one term per meaning, no noun cluster over 3 words. Make each bullet clear, concise and precise. Label **Telling** and **Asking** when a message has both. End a task with a report of at most 8 lines: branch, commits, gate, deploy status, pending, risks, tokens vs budget. *Why: The owner reads on a phone between other work. Simplified Technical English is easy to scan and hard to misread; short answers need no structure.* *Enforced by: ste.mjs (optional, by hand: bullets over the word limits).*

## Hooks
- E20: Hooks act for you. They set the model and effort of sessions and subagents from `<kit>/routing.json`: add a `Route:` line to the prompt, and a `Floor:` line for money, permissions, production or contracts. They send dev servers to Offload (coding root CLAUDE.md). They guard secrets, vendored code, protected sites, migrations and destructive commands. If a hook blocks or asks wrongly, tell the user and wait; never work around it. *Why: A rule a hook enforces needs one line, not a paragraph; a wrong block is fixed in the kit, not bypassed.* *Enforced by: route-guard; guard; offload hook.*

## Frappe / ERPNext (skill frappe-dev)
- F01: Name every Mithtech app `framith_<name>` (snake_case). Show users only the product name: `framith_tradedeal` shows "Trade Deal" in app_title, labels, page titles and the README.
- F03: Apply E03 with: only that customer's Custom Fields, Property Setters, print formats, workspaces, fixtures and small overrides go in the customer app `framith_<customer>`, which lists the generic apps in required_apps. Never put a customer check in generic code, and never fork a generic app per customer.
- F19: Keep each app's settings in one Single Settings DocType; hardcode nothing. Wrap user-facing strings in _(). Use naming series.
- F05: Apply E01 with these owners: Company, Customer, Supplier, Item, Item Group, UOM, Price List, Employee, Address, Contact, Account, Cost Center, Warehouse, tax templates, and the masters of HRMS, India Compliance and our framith_ apps. India Compliance has `gstin`; customer_wallet exists. Use Link fields, and fetch_from for read-only display.
- F06: Store no computed value unless a measured query is too slow. Then record why in the PR.
- F07: Extend before you create: Custom Fields, Property Setters, doc_events, override_doctype_class, hooks, standard reports, Print Designer, Workflows. Create a DocType only when nothing can be extended.
- F09: Classify every app as OWN or VENDORED in `.claude/vendored.txt`. *(reference)*
- F10: Make site-only changes (Custom Fields, Property Setters, Server and Client Scripts, Customize Form) freely while you work. Before production, package them in the owning app. Put fields in fixtures (F13) or install and patch code. Put server logic in controllers, hooks and API files, and client logic in doctype_js. Test the packaged changes on a fresh site.
- F11: When site-only changes exist, suggest an app for each, with the reason. Move nothing without approval, and never in bulk. Remove the database copy only after a tested move and a yes. *(reference)*
- F12: Before you change an older app without the `framith_` prefix, report its contents and the risk. Change it only with an approved plan, a backup and a trial on a site copy. *(reference)*
- F13: Export Custom Fields and Property Setters as fixtures filtered by module. Blanket fixtures overwrite other apps.
- F14: Put data changes in idempotent patches listed in patches.txt.
- F15: Query with frappe.qb, or with get_all and explicit fields. Prefer db.get_value, bulk operations, idempotent frappe.enqueue jobs, frappe.cache and search_index on filtered fields. Never concatenate SQL, and never call get_doc inside a loop.
- F16: Apply B02 in every whitelisted method. Use ignore_permissions only with a comment that says why. Use roles and User Permissions, never hardcoded users. Respect company filters.
- F17: Never write GL or stock ledger entries by hand; use the ERPNext controllers. Respect submit, cancel and amend, accounting dimensions and fiscal years.
- F20: Make apps distributable: required_apps, a version branch, README, CHANGELOG, semver, and clean after_install and before_uninstall hooks. *(reference)*
- F21: Apply E06 with FrappeTestCase tests for every DocType you touch.
- F22: Migrate only on dev and test sites, after a backup (E28). The guard enforces both. *Enforced by: guard.*
- F23: Run `bench build --app <app>` only for the app you changed.
- F24: Run the drift check (`node <kit>/driftcheck.mjs <site>`) before every production release and weekly on live customer sites. *(reference)*
- F25: Keep a generic app on a feature branch until every requirement ID in its approved spec is built and tested. *(reference)*
- F26: Reuse one demo or dev site. Create a new site only when the work conflicts with what is on it. *Why: Each extra site costs disk, setup time and a place for stale data.*
- F27: Before you plan or build on Frappe, ERPNext, HRMS or another Frappe app, read the current official docs for the feature. Never plan a Frappe feature from memory. Run `node <kit>/scripts/frappe-docs.mjs search <term>`: it lists same-name apps and core folders on the bench, then matching docs pages. Read only those pages with `get <url>`, once per session. Name the pages and the installed Frappe version in the plan. If core or an installed app has the feature or the same name, reuse it (rule E01) and say how ours differs. If docs.frappe.io is unreachable, use the bench source and say so. *Why: A session planned its own AI agent layer without knowing that Frappe 16.60 ships Flow, and mixed it up with our own flow engine app.*

## Medusa (skill medusa-dev)
- M01: Name every Mithtech plugin, module or extension `mithusa-<name>`. Show users only the product name in admin labels, page titles and the README.
- M03: Detect the Medusa version. These rules are for v2; say so when a project is v1.
- M04: Apply E01 with: the built-in commerce modules, installed plugins, our mithusa- plugins, src/modules, workflows and routes. For a new project, check medusa-factory first.
- M05: Apply E03 in this order: the module or plugin that owns the domain, a generic mithusa- plugin, then the customer project's src/ (or `mithusa-<customer>` when several of their stores share it).
- M06: Extend core, never fork it: module links, workflow hooks and steps, subscribers, src/api routes, admin widgets, and Query for cross-module reads.
- M08: Put business logic in workflows with compensation. Keep routes thin and validate them with zod.
- M09: Define models with model.define and generate migrations with the CLI. Never access another module's tables.
- M10: Use strict TypeScript with no `any`. Verify the signature of every webhook.
- M11: Publish plugins as `@mithtech-medusa/mithusa-<name>` to the private registry, with your own npm config. Use semver, @medusajs/* as peerDependencies, a README and a CHANGELOG. *(reference)*

## Next.js and JS sites (skill nextjs-js)
- N03: Before every pull request, run lint, typecheck and format, and pass the project's accessibility and performance checks.
- N04: Change no URL on CMS and marketing sites. Keep the SEO checks passing.

## Parallel work (skill orchestrate)
- P01: Run full gates, Rust builds and full test suites inside a machine-wide heavy slot: `node <kit>/scripts/slot.mjs run --label <unit> -- <command>` (`gate.mjs` takes one itself). Wait on lock files only, never on a process-name search. *Why: Many parallel sessions running full suites pushed load past 400 and twice crashed the database on its external drive.* *Enforced by: gate.mjs and slot.mjs (heavySlots in the local config, default 2).*
- P02: Give each worktree its own build folder with capped build jobs. Delete a unit's build output as soon as it merges (`node <kit>/scripts/worker.mjs <slug> <unit> --merged`), before the close gate. *Why: Shared build folders made builds link another branch's crate; separate 16 GB build folders filled the disk and killed every gate.* *Enforced by: worker.mjs sets CARGO_TARGET_DIR and CARGO_BUILD_JOBS.*
- P03: Start no unit when the drive has less than `minFreeGB` free (default 60); free merged units' build output first. *Why: A full disk stops every gate and session at once.* *Enforced by: worker.mjs.*
- P04: Give each program its own test site. Run release gates on a fresh private copy, and let tests count only the rows they create. Migrate a shared dev site only from the bench checkout. *Why: Sessions sharing one site undid each other's rows and failed each other's gates.* *Enforced by: programs.mjs register refuses a site another live program holds.*
- P05: Never start a second session for one unit. After a failed start, fix the cause and wait. Count deleted files before every merge. *Why: A duplicate worker deleted 182 tracked files on the work branch.* *Enforced by: worker.mjs refuses a unit that is already running.*
- P06: Stop only processes you started, by process id or your own port, never by name pattern. Give coordinator scripts unique names; workers keep scripts and temp files in their own worktree. *Why: Kill patterns stopped sibling sessions' browsers and jobs, and a worker overwrote the coordinator's gate script.*
- P07: When several programs run at once, one director session starts one coordinator per program and registers it (`node <kit>/scripts/programs.mjs register`). Only the user or the director briefs a coordinator. A coordinator briefs only its own workers; side chats hand over instead of briefing. *Why: A side chat re-tasked a session the coordinator also briefed, and two sessions set up the same production site.*
- P08: Give every shared resource (shared site or stack, design system, production site, shared contract) one owning program: `node <kit>/scripts/programs.mjs claim <resource> --program <slug>`. Only the owner's coordinator writes to it or briefs a production writer. *Why: Parallel programs shipping layers on one shared stack reverted each other.* *Enforced by: programs.mjs claim refuses a resource another live program owns.*
- P09: Merge one unit at a time, then run the full gate once the whole batch is merged. Checkers read diffs and test in the unit's own worktree, never switching branches in a shared checkout. *Why: Units that pass their own gates break each other at merge, and a checker switched branches under other sessions.*
- P10: Workers commit early, run the final gate in the foreground before ending a turn, and resume their own session after a token cap. Headless workers start lean, without MCP servers. *Why: Workers spent up to 1.2M tokens and committed nothing; background gates finished after the worker stopped; fixed start-up context was 58 percent of one program's tokens.* *Enforced by: worker.mjs (leanWorkers, default on).*
- P11: Estimate a cross-cutting rebuild at three times a feature unit and split it in two. Before reviewing a resumed unit, check each brief item against the diff. *Why: A cross-cutting unit estimated at 110k tokens took 350k, and a paused unit looked finished from its history.*
- P12: Check machine health with `node <kit>/scripts/health.mjs` before you start a session and after each unit ends. At hold (exit 1), start no new session and queue the units. At pause (exit 2), stop sessions in this order: read-only sessions, then the newest worker that has committed, then coordinators. Never stop a session during a merge, migrate or commit. A coordinator pauses only its own sessions; the director pauses across coordinators. Write each paused unit and its last commit in `status.md` and tell the user in one line. Resume one unit at a time, oldest first, when the check is ok. *Why: Seventeen sessions ran at once on one Mac with nothing that watched memory; heavy slots and the disk floor do not stop memory pressure or swap.* *Enforced by: health.mjs; worker.mjs refuses a start at hold or pause.*

## Rust (skill rust-dev)
- R01: Keep core crates free of network and connector dependencies.
- R02: Use no unwrap or todo!() on feature paths. Keep clippy clean with the repo's config.
- R04: Limit build parallelism with `CARGO_BUILD_JOBS=4` (or `-j 4`).
- R05: Keep Tauri commands as thin wrappers over core. Commit the generated TypeScript types.

## Other stacks (Go, Flutter, Python, Tally TDL, Docker/k3s) (skill other-stack)
- O01: Read the project's CLAUDE.md for its gate command; if it has none, propose one and ask. Follow the stack's official linters, and read the official docs before you use an unfamiliar API.

## Business software (all stacks) (skill enterprise-core)
- B01: Take the tenant from the logged-in session, never from the request.
- B02: Check permissions and record scope on the server, not only in the UI.
- B03: Never use floats for money or quantities. Do no money math in the UI.
- B04: Never edit a posted document. Make each correction a new document.
- B05: Write the document and its outbox row in one transaction.
- B06: Put idempotency keys on every command and webhook. Retry with backoff, then send failures to a dead-letter queue.
- B07: Version offline sync and test its conflict rules.
- B08: Keep migrations compatible with the previous release. Make every data change safe to run twice. Rehearse it on a copy of production data, never on a protected site (E28).
- B09: Mask personal data in logs.
- B10: Never run a database query inside a loop over records. Paginate every list endpoint.
- B12: Calculate Indian tax only with India Compliance. When Medusa connects to ERPNext, ERPNext owns invoices and tax; Medusa never recalculates statutory tax.

Lessons and gotchas (152): `lessons` in kit/rules.json, shown in each stack skill.
