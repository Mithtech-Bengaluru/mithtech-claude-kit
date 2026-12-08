#!/usr/bin/env node
// Registry of live programs for the director level (rules P07, P08). One file per machine:
// ~/.claude/mithtech-kit/programs.json. Zero tokens.
//   node kit/scripts/programs.mjs list
//   node kit/scripts/programs.mjs register <slug> --repo <path> [--site <test site>] [--coordinator <session id>] [--shared-repo]
//   node kit/scripts/programs.mjs claim <resource> --program <slug>      one owner per shared resource
//   node kit/scripts/programs.mjs release <resource> | --program <slug>  free one, or all of a program's
//   node kit/scripts/programs.mjs done <slug>                            finish a program and free its resources
//   node kit/scripts/programs.mjs owner <resource>                       print the owning program (exit 1 if none)
//   node kit/scripts/programs.mjs pending                                open approvals and questions in every program
// Shared resources: a shared site or stack, a design system, a production site, a contract file. Name them
// plainly, for example `site:framith-final.localhost`, `repo:tonaldepth`, `prod:<site>`.
import fs from 'node:fs';
import path from 'node:path';
import { CLAUDE_DIR, readJSON, writeJSON, readText, exists, today } from '../lib/common.mjs';

export const REG = () => process.env.MITHTECH_PROGRAMS || path.join(CLAUDE_DIR, 'mithtech-kit', 'programs.json');
const load = () => { const r = readJSON(REG(), {}); r.programs ||= {}; r.resources ||= {}; return r; };
const save = (r) => { fs.mkdirSync(path.dirname(REG()), { recursive: true }); writeJSON(REG(), r); };
const active = (r) => Object.entries(r.programs).filter(([, p]) => p.status !== 'done');

const [cmd, arg, ...rest] = process.argv.slice(2);
const val = (k) => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : null; };
const die = (m, code = 1) => { console.error(m); process.exit(code); };
const r = load();

if (cmd === 'list' || !cmd) {
  const a = active(r);
  if (!a.length) { console.log('no live programs'); process.exit(0); }
  console.log('| Program | Repo | Test site | Coordinator | Resources | Since |\n|---|---|---|---|---|---|');
  for (const [s, p] of a) console.log(`| ${s} | ${p.repo} | ${p.site || '-'} | ${p.coordinator || '-'} | ${Object.keys(r.resources).filter((k) => r.resources[k] === s).join(', ') || '-'} | ${p.since} |`);
} else if (cmd === 'register') {
  if (!arg || !val('--repo')) die('usage: register <slug> --repo <path> [--site x] [--coordinator id] [--shared-repo]', 2);
  const repo = path.resolve(val('--repo'));
  const clash = active(r).find(([s, p]) => s !== arg && p.repo === repo);
  if (clash && !rest.includes('--shared-repo')) die(`repo ${repo} already belongs to live program ${clash[0]}; pass --shared-repo only when the two programs own disjoint files`);
  const site = val('--site');
  const siteClash = site && active(r).find(([s, p]) => s !== arg && p.site === site);
  if (siteClash) die(`test site ${site} already belongs to live program ${siteClash[0]}; give each program its own site (P04)`);
  r.programs[arg] = { ...r.programs[arg], repo, site: site || r.programs[arg]?.site || null, coordinator: val('--coordinator') || r.programs[arg]?.coordinator || null, status: 'live', since: r.programs[arg]?.since || today() };
  if (site) r.resources[`site:${site}`] = arg;
  save(r); console.log(`registered ${arg} (${repo})`);
} else if (cmd === 'claim') {
  const prog = val('--program');
  if (!arg || !prog) die('usage: claim <resource> --program <slug>', 2);
  if (!r.programs[prog] || r.programs[prog].status === 'done') die(`no live program ${prog}; register it first`);
  const own = r.resources[arg];
  if (own && own !== prog && r.programs[own]?.status !== 'done') die(`${arg} is owned by ${own}; ask that coordinator or the director to hand it over`);
  r.resources[arg] = prog; save(r); console.log(`${arg} -> ${prog}`);
} else if (cmd === 'release') {
  const prog = val('--program') || (arg === '--program' ? rest[0] : null);
  if (prog) { for (const k of Object.keys(r.resources)) if (r.resources[k] === prog) delete r.resources[k]; }
  else if (arg) delete r.resources[arg];
  else die('usage: release <resource> | --program <slug>', 2);
  save(r); console.log('released');
} else if (cmd === 'done') {
  if (!r.programs[arg]) die(`no program ${arg}`);
  r.programs[arg].status = 'done'; r.programs[arg].ended = today();
  for (const k of Object.keys(r.resources)) if (r.resources[k] === arg) delete r.resources[k];
  save(r); console.log(`${arg} done; resources freed`);
} else if (cmd === 'owner') {
  const own = r.resources[arg];
  if (!own) process.exit(1);
  console.log(own);
} else if (cmd === 'pending') {
  // per program: modules whose next gate is not approved yet, and open questions
  console.log('| Program | Waiting for approval | Open questions | Review |\n|---|---|---|---|');
  for (const [s, p] of active(r)) {
    const prog = path.join(p.repo, 'docs', 'programs', s);
    const approved = new Set(readText(path.join(prog, 'approvals.md')).split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((c) => c.length >= 7 && /approved/i.test(c[4])).map((c) => `${c[1]}/${c[2]}`));
    const mods = exists(path.join(prog, 'modules')) ? fs.readdirSync(path.join(prog, 'modules')).filter((m) => fs.statSync(path.join(prog, 'modules', m)).isDirectory()) : [];
    const waiting = [];
    for (const m of mods) for (const [g, f] of [['G1', 'G1.md'], ['G2', 'G2.html'], ['G3', 'G3.md']]) {
      if (approved.has(`${g}/${m}`)) continue;
      if (exists(path.join(prog, 'modules', m, f))) waiting.push(`${g}/${m}`);
      break;
    }
    const q = readText(path.join(p.repo, '.claude', 'tasks', s, 'questions.md')).split('\n').filter((l) => /^\s*-\s/.test(l)).length;
    console.log(`| ${s} | ${waiting.join(', ') || '-'} | ${q} | cd ${p.repo} && node <kit>/review.mjs ${s} |`);
  }
} else die(`unknown command ${cmd}`, 2);
