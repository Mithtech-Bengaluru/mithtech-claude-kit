#!/usr/bin/env node
// SessionStart: print the last self-update result once, start a background update check
// (at most once a day), then the safety lines (never cut) and at most 5 lines about the current project.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { KIT, STATE, readJSON, writeJSON, readStdin, readText, git, exists, localConfig, kitVersion } from '../lib/common.mjs';

let input = {};
try { input = JSON.parse(readStdin() || '{}'); } catch {}
const cwd = input.cwd || process.cwd();
const out = [];     // project lines, cut to 5
const safety = [];  // always printed, first
const notes = [];   // kit messages, printed last when there is room

const st = readJSON(STATE, {});
if (st.message && !st.shown) { notes.push(`kit: ${st.message}`); st.shown = true; writeJSON(STATE, st); }
if (st.skillsMessage && !st.skillsShown) { notes.push(st.skillsMessage); st.skillsShown = true; writeJSON(STATE, st); }
// MITHTECH_NO_BACKGROUND: the tests set it, so no detached child outlives them and refills their temp folder.
const background = !process.env.MITHTECH_NO_BACKGROUND;
if (background && (!st.lastCheck || Date.now() - Date.parse(st.lastCheck) > 24 * 3600e3)) {
  st.lastCheck = new Date().toISOString(); writeJSON(STATE, st);
  const child = spawn(process.execPath, [path.join(KIT, 'scripts', 'update.mjs'), '--background'], { detached: true, stdio: 'ignore' });
  child.unref();
}
// skill sync (own daily timer; reads the master list from main, never needs a release tag)
if (background && (!st.lastSkillSync || Date.now() - Date.parse(st.lastSkillSync) > 24 * 3600e3)) {
  st.lastSkillSync = new Date().toISOString(); writeJSON(STATE, st);
  const sk = spawn(process.execPath, [path.join(KIT, 'scripts', 'skills.mjs'), 'sync', '--background'], { detached: true, stdio: 'ignore' });
  sk.unref();
}

const top = git(cwd, 'rev-parse', '--show-toplevel').out || cwd;
const branch = git(cwd, 'rev-parse', '--abbrev-ref', 'HEAD').out || '-';
const has = (f) => exists(path.join(top, f));
const stack = has('apps') && has('sites') ? 'frappe bench'
  : has('hooks.py') || globHooks(top) ? 'frappe app'
  : /@medusajs\//.test(readPkg(top)) ? 'medusa'
  : /"next"/.test(readPkg(top)) ? 'nextjs'
  : has('Cargo.toml') ? 'rust' : has('go.mod') ? 'go' : has('pubspec.yaml') ? 'flutter'
  : has('pyproject.toml') ? 'python' : has('package.json') ? 'js' : 'other';
const inRepo = !!git(cwd, 'rev-parse', '--show-toplevel').out;
const childRepos = inRepo ? [] : subRepos(top);
if (!inRepo && stack === 'other' && childRepos.length) out.push(`project: none (${path.basename(top)} holds ${childRepos.length} repos, for example ${childRepos.slice(0, 3).join(', ')}). Name the repo you work in; skip project steps until then.`);
else out.push(`project: ${path.basename(top)} | stack: ${stack} | branch: ${branch}${stack === 'frappe bench' ? ' | each app under apps/ is its own repo' : ''}`);
// hooks run from the plugin cache, scripts from the clone: say so when they differ
const cfg0 = localConfig();
const cloneV = cfg0.kitPath ? readText(path.join(cfg0.kitPath, 'kit', 'VERSION')).trim() : '';
if (cloneV && cloneV !== kitVersion()) safety.push(`kit: hooks are v${kitVersion()} but scripts are v${cloneV}. Run node ${path.join(cfg0.kitPath, 'kit', 'install.mjs')} --update, then restart.`);
if (/^frappe/.test(stack)) {
  const prot = [...new Set([...(readJSON(path.join(KIT, 'hooks', 'guard-rules.json'), {}).protectedSites || []), ...(cfg0.protectedSites || [])])];
  if (prot.length) safety.push(`protected sites (real data, never touch): ${prot.join(', ')}`);
}

const tasks = path.join(top, '.claude', 'tasks');
if (exists(tasks)) {
  const progs = fs.readdirSync(tasks).filter((d) => exists(path.join(tasks, d, 'status.md')))
    .map((d) => ({ d, t: fs.statSync(path.join(tasks, d, 'status.md')).mtimeMs })).sort((a, b) => b.t - a.t);
  if (progs[0]) {
    const s = fs.readFileSync(path.join(tasks, progs[0].d, 'status.md'), 'utf8');
    const gate = (s.match(/^gate:\s*(.+)$/im) || [])[1] || '?';
    out.push(`program: ${progs[0].d} | gate: ${gate} | resume: ORCHESTRATE resume ${progs[0].d}`);
  }
}
const read = ['CLAUDE.md', 'HANDOFF.md'].filter(has);
if (read.length) out.push(`read first: ${read.join(', ')}`);
if (has('.claude/owns.txt')) safety.push('worker session: edit only files in .claude/owns.txt; questions go to questions.md');
const body = out.slice(0, 5);
process.stdout.write([...safety, ...body, ...notes.slice(0, Math.max(0, 5 - body.length))].join('\n') + '\n');

function readPkg(d) { try { return fs.readFileSync(path.join(d, 'package.json'), 'utf8'); } catch { return ''; } }
function subRepos(d) { try { return fs.readdirSync(d).filter((x) => !x.startsWith('.') && exists(path.join(d, x, '.git'))); } catch { return []; } }
function globHooks(d) { try { return fs.readdirSync(d).some((x) => exists(path.join(d, x, 'hooks.py'))); } catch { return false; } }
