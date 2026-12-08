#!/usr/bin/env node
// Optional ASD-STE100 check for bullets (rule C02). Not part of the gate; run it by hand on a file.
// It lists bullet sentences that break a rule: more than 20 words for an instruction or 25 for a
// description, passive voice, or a word from a short banned list. It is a heuristic, not the STE dictionary.
//   node kit/scripts/ste.mjs [files...]     (default: kit/rules.json rules and every skill's SKILL.md)
import fs from 'node:fs';
import path from 'node:path';
import { KIT, readJSON, readText } from '../lib/common.mjs';

export const MAX_INSTRUCTION = 20, MAX_DESCRIPTION = 25;
const BANNED = ['utilize', 'utilise', 'leverage', 'facilitate', 'in order to', 'via', 'e.g.', 'i.e.', 'etc.', 'please', 'basically', 'simply', 'obviously'];
const PASSIVE = /\b(?:is|are|was|were|be|been|being)\s+(?:\w+ly\s+)?(?:\w+ed|built|done|made|kept|given|known|shown|sent|set|run|written|taken|held|found|left|read|seen|put|cut)\b/i;
// a sentence that starts with one of these words describes; any other start is read as an instruction
const DESCRIBES = /^(a|an|the|this|that|these|those|it|its|they|their|there|each|every|one|no|some|all|both|most|only|when|if|after|before|while|why|default|[A-Z][\w-]*:)$/i;

// Plain text of one line: no code spans, links or markup.
const plain = (s) => s.replace(/`[^`]*`/g, 'X').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_]/g, '').trim();

export function sentences(text) {
  // split after . ? ! when a space and a capital, a code span or a digit follow
  return plain(text).split(/(?<=[.?!])\s+(?=[A-Z0-9"(X])/).map((s) => s.trim()).filter((s) => /[a-z]/i.test(s));
}

export function problems(s) {
  const out = [];
  const words = s.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w));
  const max = DESCRIBES.test(words[0] || '') ? MAX_DESCRIPTION : MAX_INSTRUCTION;
  if (words.length > max) out.push(`${words.length} words (max ${max})`);
  if (PASSIVE.test(s)) out.push('passive');
  const low = ` ${s.toLowerCase()} `;
  const b = BANNED.find((w) => low.includes(` ${w} `) || low.includes(` ${w},`));
  if (b) out.push(`word "${b}"`);
  return out;
}

// Bullets of a markdown file: not code, tables, headings, comments, frontmatter or generated blocks.
export function bulletsOf(md) {
  const out = [];
  let fence = false, comment = false, gen = false, front = md.startsWith('---');
  for (const [i, raw] of md.split('\n').entries()) {
    const l = raw.trim();
    if (front) { if (i > 0 && l === '---') front = false; continue; }
    // generated rule and lesson blocks are checked at their source, kit/rules.json
    if (/^<!-- kit-(rules|lessons):[\w-]+:start -->$/.test(l)) { gen = true; continue; }
    if (/^<!-- kit-(rules|lessons):[\w-]+:end -->$/.test(l)) { gen = false; continue; }
    if (gen) continue;
    if (l.startsWith('```')) { fence = !fence; continue; }
    if (fence) continue;
    if (l.startsWith('<!--')) { comment = !l.includes('-->'); continue; }
    if (comment) { if (l.includes('-->')) comment = false; continue; }
    if (/^([-*]|\d+\.)\s+/.test(l)) out.push(l.replace(/^([-*]|\d+\.)\s+/, ''));
  }
  return out;
}

// findings for a list of bullets: [{ bullet, sentence, problems }]
export function findings(bullets) {
  const out = [];
  for (const b of bullets) for (const s of sentences(b)) { const p = problems(s); if (p.length) out.push({ sentence: s, problems: p }); }
  return out;
}

function defaults() {
  const rules = readJSON(path.join(KIT, 'rules.json'));
  const skillDir = path.join(KIT, 'skills');
  const md = fs.readdirSync(skillDir).map((d) => path.join(skillDir, d, 'SKILL.md')).filter((f) => fs.existsSync(f));
  return [
    { name: 'kit/rules.json', bullets: rules.groups.flatMap((g) => g.rules.map((r) => r.text)) },
    ...md.map((f) => ({ name: path.relative(path.dirname(KIT), f), bullets: bulletsOf(readText(f)) })),
  ];
}

if (process.argv[1]?.endsWith('ste.mjs')) {
  const files = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const targets = files.length ? files.map((f) => ({ name: f, bullets: bulletsOf(readText(path.resolve(f))) })) : defaults();
  for (const t of targets) {
    const f = findings(t.bullets);
    console.log(`${t.name}: ${t.bullets.length} bullets, ${f.length} sentence(s) to fix`);
    for (const x of f) console.log(`  ${x.problems.join(', ')}: ${x.sentence.slice(0, 110)}`);
  }
}
