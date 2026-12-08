#!/usr/bin/env node
// Cheap ASD-STE100 check (rule C02). Scores each sentence of the kit's rules and skills against three
// heuristics: at most 20 words, no passive voice, no word from a short banned list. A file passes at
// 80 percent or more. It is a heuristic, not a full STE dictionary check.
//   node kit/scripts/ste.mjs [--check] [--min 80] [--verbose] [files...]
import fs from 'node:fs';
import path from 'node:path';
import { KIT, readJSON, readText } from '../lib/common.mjs';

const args = process.argv.slice(2);
const check = args.includes('--check'), verbose = args.includes('--verbose');
const mi = args.indexOf('--min');
const MIN = mi >= 0 ? Number(args[mi + 1]) : 80;
const files = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--min');

export const MAX_WORDS = 20;
const BANNED = ['utilize', 'utilise', 'leverage', 'facilitate', 'in order to', 'via', 'e.g.', 'i.e.', 'etc.', 'please', 'basically', 'simply', 'obviously'];
const PASSIVE = /\b(?:is|are|was|were|be|been|being)\s+(?:\w+ly\s+)?(?:\w+ed|built|done|made|kept|given|known|shown|sent|set|run|written|taken|held|found|left|read|seen|put|cut)\b/i;

// Plain text of one line: no code spans, links or markup.
const plain = (s) => s.replace(/`[^`]*`/g, 'X').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_]/g, '').trim();

export function sentences(text) {
  // split after . ? ! when a space and a capital, a backtick or a digit follow; keep abbreviations whole
  return plain(text).split(/(?<=[.?!])\s+(?=[A-Z0-9"(X])/).map((s) => s.trim()).filter((s) => /[a-z]/i.test(s));
}

export function problems(s) {
  const out = [];
  const words = s.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w));
  if (words.length > MAX_WORDS) out.push(`${words.length} words`);
  if (PASSIVE.test(s)) out.push('passive');
  const low = ` ${s.toLowerCase()} `;
  const b = BANNED.find((w) => low.includes(` ${w} `) || low.includes(` ${w},`));
  if (b) out.push(`word "${b}"`);
  return out;
}

// Prose lines of a markdown file: bullets and paragraphs, not code, tables, headings, comments or frontmatter.
export function proseOf(md) {
  const out = [];
  let fence = false, comment = false, gen = false, front = md.startsWith('---');
  for (const [i, raw] of md.split('\n').entries()) {
    const l = raw.trim();
    if (front) { if (i > 0 && l === '---') front = false; continue; }
    // generated rule and lesson blocks are scored at their source, kit/rules.json
    if (/^<!-- kit-(rules|lessons):[\w-]+:start -->$/.test(l)) { gen = true; continue; }
    if (/^<!-- kit-(rules|lessons):[\w-]+:end -->$/.test(l)) { gen = false; continue; }
    if (gen) continue;
    if (l.startsWith('```')) { fence = !fence; continue; }
    if (fence) continue;
    if (l.startsWith('<!--')) { comment = !l.includes('-->'); continue; }
    if (comment) { if (l.includes('-->')) comment = false; continue; }
    if (!l || l.startsWith('#') || l.startsWith('|')) continue;
    out.push(l.replace(/^[-*]\s+|^\d+\.\s+/, ''));
  }
  return out;
}

export function score(lines) {
  let total = 0, ok = 0;
  const bad = [];
  for (const line of lines) for (const s of sentences(line)) {
    total++;
    const p = problems(s);
    if (p.length) bad.push(`${p.join(', ')}: ${s.slice(0, 100)}`); else ok++;
  }
  return { total, ok, pct: total ? Math.round((ok / total) * 100) : 100, bad };
}

function defaults() {
  const rules = readJSON(path.join(KIT, 'rules.json'));
  const skillDir = path.join(KIT, 'skills');
  const md = fs.readdirSync(skillDir).map((d) => path.join(skillDir, d, 'SKILL.md')).filter((f) => fs.existsSync(f));
  return [
    { name: 'kit/rules.json (rules)', lines: rules.groups.flatMap((g) => g.rules.map((r) => r.text)) },
    { name: 'kit/rules.json (lessons)', info: true, lines: (rules.lessons || []).map((l) => l.text) },
    ...md.map((f) => ({ name: path.relative(path.dirname(KIT), f), lines: proseOf(readText(f)) })),
  ];
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('ste.mjs')) {
  const targets = files.length ? files.map((f) => ({ name: f, lines: proseOf(readText(path.resolve(f))) })) : defaults();
  let fail = 0;
  for (const t of targets) {
    const r = score(t.lines);
    const pass = r.pct >= MIN;
    if (!pass && !t.info) fail++;
    if (!check || !pass || verbose) console.log(`${pass ? 'ok  ' : t.info ? 'info' : 'FAIL'} ${r.pct}% STE (${r.ok}/${r.total}) ${t.name}`);
    if (verbose || (!pass && !check)) for (const b of r.bad) console.log(`     ${b}`);
  }
  if (fail) { console.error(`ste: ${fail} file(s) below ${MIN} percent; run node kit/scripts/ste.mjs --verbose`); process.exit(1); }
}
