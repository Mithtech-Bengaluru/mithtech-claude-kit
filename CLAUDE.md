# mithtech-kit
Purpose: the Mithtech Claude Code kit (rules, hooks, skills, installer). This repo is the kit's source.

## If the user asks you to install the kit
1. Run `node <this folder>/kit/install.mjs` yourself.
2. Show the user the lines the installer prints under "ONE STEP FOR YOU", and say where they go: Claude app, Settings > Your Claude > Instructions. Tell them to remove older Mithtech kit lines there first.
3. Tell them to restart Claude Code. Check with `node <this folder>/kit/install.mjs --doctor`.

## Gate (must pass before "done")
- `.claude/gate`: `node kit/tests/run.mjs --quiet && node kit/scripts/rules.mjs --check && node kit/scripts/skills.mjs docs --check && node kit/scripts/ste.mjs --check`

## Where things live
- `kit/rules.json`: the one source of every rule. Run `node kit/scripts/rules.mjs` after editing it; never edit `RULES.md`, the global template or skill rule blocks by hand.
- `kit/hooks/`, `kit/lib/guard.mjs`, `kit/hooks/guard-rules.json`: the guard. Every guard change needs a test in `kit/tests/run.mjs`.
- `kit/install.mjs`: installer, doctor, uninstall, rollback.

## Project hard rules
- One branch, `main`. Remote: Forgejo `mithtech/mithtech-claude-kit`. Push only with the owner's yes.
- No machine names, hostnames, customer names or secrets in this repo; they go in `~/.claude/mithtech-kit.local.json`.
- Bump `kit/VERSION` and `kit/.claude-plugin/plugin.json` together, and add a CHANGELOG entry.

## Handoff and pending work
- `HANDOFF.md`: current state, what is next, known risks. Update it when a task ends.
- `pending_work/`: one short file per unfinished item.
