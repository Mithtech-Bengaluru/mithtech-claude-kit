#!/usr/bin/env node
// Run the project's gate (.claude/gate, else the npm "gate" script) and record a pass for the current commit.
//   node kit/scripts/gate.mjs [--gate "<cmd>"]
// The guard lets a deploy run without a prompt only after a fresh pass (rule E08).
import { spawnSync } from 'node:child_process';
import { repoInfo, stampGate } from '../lib/git.mjs';
import { findGate } from './ship.mjs';

const args = process.argv.slice(2);
const i = args.indexOf('--gate');
const info = repoInfo(process.cwd());
if (!info) { console.error('gate: not inside a git repo'); process.exit(1); }
const gate = findGate(info.dir, i >= 0 ? args[i + 1] : null);
if (!gate) { console.error('gate: none defined; add .claude/gate or an npm "gate" script, or pass --gate "<cmd>"'); process.exit(1); }
console.log(`gate (${gate.from}): ${gate.cmd}`);
const r = spawnSync(gate.cmd, { shell: true, cwd: info.dir, stdio: 'inherit' });
if ((r.status ?? 1) !== 0) { console.error(`gate: FAILED (exit ${r.status ?? 1}); no pass recorded`); process.exit(r.status ?? 1); }
const st = stampGate(info.dir);
console.log(`gate: PASS recorded for ${st.head.slice(0, 7)}`);
