#!/usr/bin/env node
// Machine health check for parallel sessions (rule P12). Uses no tokens.
//   node kit/scripts/health.mjs [--json] [--dir <path on the work drive>]
// Exit 0 ok, 1 hold (start no new session), 2 pause (stop sessions in the P12 order).
import { check } from '../lib/health.mjs';

const args = process.argv.slice(2);
const di = args.indexOf('--dir');
const r = check(di >= 0 ? args[di + 1] : process.cwd());
const s = r.sample;
if (args.includes('--json')) console.log(JSON.stringify(r));
else console.log(`health: ${r.level} | free memory ${s.freePct}% | swap ${s.swapMB} MB | load ${s.load.toFixed(1)}/${s.cores} cores | disk ${s.diskGB} GB${r.why.length ? ` | ${r.why.join('; ')}` : ''}`);
process.exit(r.code);
