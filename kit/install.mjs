#!/usr/bin/env node
// Mithtech kit installer. Zero tokens, about a minute, safe to re-run.
//   node kit/install.mjs                install or repair
//   node kit/install.mjs --update       after a pull (also run by the self-updater)
//   node kit/install.mjs --doctor [--probe-models]   checks and fixes new conflicts
//   node kit/install.mjs --uninstall    remove the kit and restore backups
//   node kit/install.mjs --rollback     go back to the previous release tag and re-install it
//   --apply-conflicts                   apply the conflict scan's line rewrites (default: report only)
//   node kit/install.mjs --update-projects [--dry-run] [--adopt <CLAUDE.md>]   refresh the kit block in project CLAUDE.md files
//   Every run also syncs skills with the master list (kit/registry/skills.json on main).
// Options: --coding-root <dir>, --machine <name>, --shared-root <dir|auto>, --quiet, --dry-run
//   --shared-root <dir|auto>: the folder shared between this person's Macs (repo secrets live there)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  KIT, REPO, HOME, CLAUDE_DIR, LOCAL_CFG, MANIFEST, CONFLICT_LOG, IS_WIN, readJSON, writeJSON, readText, exists,
  backup, recordCreated, run, git, localConfig, saveLocalConfig, kitVersion, semverCmp, today,
} from './lib/common.mjs';
import { scanConflicts } from './lib/conflicts.mjs';
import { checkRouting } from './lib/route.mjs';
import * as LS from './lib/git.mjs';
import { helperList } from './scripts/gh-credential.mjs';

const args = process.argv.slice(2);
const has = (k) => args.includes(k);
const val = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const quiet = has('--quiet'), dry = has('--dry-run');
const say = (...m) => { if (!quiet) console.log(...m); };
const SETTINGS = path.join(CLAUDE_DIR, 'settings.json');
const GLOBAL_MD = path.join(CLAUDE_DIR, 'CLAUDE.md');
const MKT = 'mithtech-kit', PLUGIN = 'mithtech@mithtech-kit';
const KS = '<!-- mithtech-kit:start -->', KE = '<!-- mithtech-kit:end -->';
const kitPathFwd = REPO.replace(/\\/g, '/');

function claude(...a) { return run('claude', a, { timeout: 120000 }); }

// ---------- local config ----------
function ensureLocalConfig() {
  const cfg = localConfig();
  const codingRoot = val('--coding-root') || cfg.codingRoot || path.dirname(REPO);
  const next = {
    _doc: 'Per-machine kit config. Never committed. Holds machine-specific names (dev sites, customer apps, production patterns).',
    codingRoot, machine: val('--machine') || cfg.machine || os.hostname().split('.')[0].replace(/[^\w.-]/g, '-'),
    maxParallel: cfg.maxParallel ?? 0, heavySlots: cfg.heavySlots ?? 2, minFreeGB: cfg.minFreeGB ?? 60, leanWorkers: cfg.leanWorkers ?? true, modelRemap: cfg.modelRemap || {}, models: cfg.models || {},
    kitPath: REPO, os: process.platform, claudeDir: CLAUDE_DIR,
    devSites: cfg.devSites || [], customerApps: cfg.customerApps || {}, prodPatterns: cfg.prodPatterns || [],
    ownGitOwners: cfg.ownGitOwners || [], privateNames: cfg.privateNames || [], projects: cfg.projects || [],
    benchPath: cfg.benchPath || null, allowFable: cfg.allowFable ?? false,
    // --shared-root auto (or no value ever set): use <Syncthing "default" folder>/0000.codesync
    sharedRoot: val('--shared-root') === 'auto' ? undefined : val('--shared-root') || cfg.sharedRoot || undefined,
    ...pick(cfg, ['worktreeRoot', 'lastModelProbe', 'protectedSites', 'allowUnsignedUpdates', 'skillsFromMain']),
  };
  if (!dry) { if (!exists(LOCAL_CFG)) recordCreated(LOCAL_CFG); saveLocalConfig(next); }
  return next;
}
const pick = (o, ks) => Object.fromEntries(ks.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));

// ---------- plugin ----------
// Version Claude Code has cached for the kit plugin (null when not installed).
const pluginVersion = () => readJSON(path.join(CLAUDE_DIR, 'plugins', 'installed_plugins.json'), {}).plugins?.[PLUGIN]?.[0]?.version || null;
function installPlugin(update) {
  const known = readJSON(path.join(CLAUDE_DIR, 'plugins', 'known_marketplaces.json'), {});
  update = update || (pluginVersion() && pluginVersion() !== kitVersion()); // a stale cache needs an update, even on a plain run
  let r;
  // a marketplace entry that points at another folder (an older kit clone) is replaced by this one
  const stale = known[MKT] && !JSON.stringify(known[MKT]).replace(/\\\\/g, '/').includes(kitPathFwd);
  if (stale && !dry) { claude('plugin', 'marketplace', 'remove', MKT); update = true; }
  if (!known[MKT] || stale) r = claude('plugin', 'marketplace', 'add', REPO, '--scope', 'user');
  else if (update) r = claude('plugin', 'marketplace', 'update', MKT);
  const list = claude('plugin', 'list').out;
  if (!list.includes(PLUGIN)) r = claude('plugin', 'install', PLUGIN, '--scope', 'user', '-y');
  else if (update) r = claude('plugin', 'update', PLUGIN);
  const ok = claude('plugin', 'list').out.includes(PLUGIN);
  if (!ok) {
    // fallback: register through settings (supported keys); Claude Code installs it on next start
    const s = readJSON(SETTINGS, {});
    s.extraKnownMarketplaces = { ...(s.extraKnownMarketplaces || {}), [MKT]: { source: { source: 'directory', path: REPO } } };
    s.enabledPlugins = { ...(s.enabledPlugins || {}), [PLUGIN]: true };
    if (!dry) { backup(SETTINGS); writeJSON(SETTINGS, s); }
    return `plugin registered in settings (CLI said: ${(r?.err || r?.out || '').split('\n')[0] || 'n/a'})`;
  }
  return 'plugin installed';
}

// ---------- settings ----------
function mergeSettings() {
  const kitS = JSON.parse(readText(path.join(KIT, 'settings.kit.json')).replaceAll('{{KIT}}', `${kitPathFwd}/kit`));
  const s = readJSON(SETTINGS, {});
  const m = readJSON(MANIFEST, { backups: [], created: [] });
  m.added = m.added || { allow: [], deny: [], ask: [] };
  s.permissions = s.permissions || {};
  let added = 0, removed = 0;
  for (const k of ['allow', 'deny', 'ask']) {
    const cur = new Set(s.permissions[k] || []);
    // rules an older kit version added and this version dropped
    for (const r of [...m.added[k]]) if (!kitS[k].includes(r)) { if (cur.delete(r)) removed++; m.added[k] = m.added[k].filter((x) => x !== r); }
    for (const r of kitS[k]) if (!cur.has(r)) { cur.add(r); added++; if (!m.added[k].includes(r)) m.added[k].push(r); }
    s.permissions[k] = [...cur];
  }
  added += removed;
  let statusNote = 'statusline kept';
  if (!s.statusLine) { s.statusLine = { type: 'command', command: `node "${kitPathFwd}/kit/scripts/statusline.mjs"`, padding: 0 }; m.statusLine = true; statusNote = 'statusline added'; }
  if (added || m.statusLine) {
    if (!dry) { backup(SETTINGS); writeJSON(SETTINGS, s); writeJSON(MANIFEST, m); }
  }
  return `${added - removed} permission rule(s) added, ${removed} outdated kit rule(s) removed; ${statusNote}`;
}

// ---------- global CLAUDE.md ----------
function writeGlobalMd() {
  // Paths differ per Mac: <coding root> becomes this Mac's coding root when it is set.
  const root = localConfig().codingRoot;
  let tpl = readText(path.join(KIT, 'templates', 'global-CLAUDE.md')).replaceAll('{{KIT}}', `${kitPathFwd}/kit`).replaceAll('{{VERSION}}', kitVersion());
  if (root) tpl = tpl.replaceAll('<coding root>', root.replaceAll('\\', '/'));
  const lines = tpl.trim().split('\n').length;
  if (lines > 58) throw new Error(`global CLAUDE.md template has ${lines} lines (limit 60)`);
  const block = `${KS}\n${tpl.trim()}\n${KE}`;
  const cur = readText(GLOBAL_MD);
  let next;
  if (cur.includes(KS) && cur.includes(KE)) next = cur.slice(0, cur.indexOf(KS)) + block + cur.slice(cur.indexOf(KE) + KE.length);
  else next = (cur.trim() ? cur.trimEnd() + '\n\n' : '') + block + '\n';
  if (next === cur) return 'global CLAUDE.md up to date';
  if (!dry) { if (cur) backup(GLOBAL_MD); else recordCreated(GLOBAL_MD); fs.writeFileSync(GLOBAL_MD, next); }
  return cur ? 'global CLAUDE.md updated' : 'global CLAUDE.md created';
}

// ---------- project CLAUDE.md files (from kit/templates/CLAUDE.<stack>.md) ----------
// The kit owns only the block between PS... and KE. Marked files and {{KIT_BLOCK}} placeholders update
// automatically; an old unmarked template file changes only with --adopt <its path> (one per yes).
const PS = '<!-- mithtech-kit:project';
const OLD_KIT_LINES = [/^- Follow the Mithtech kit rules \(global CLAUDE\.md\) and the [\w-]+ skill\.?\s*$/, /^Vendored paths are listed in `\.claude\/vendored\.txt`;.*$/, /^Current state and history: \[HANDOFF\.md\]\(HANDOFF\.md\)\.?\s*$/];
function projectBlock(skill) {
  return [`${PS} skill=${skill} v=${kitVersion()} -->`, '## Kit',
    `- Follow the Mithtech kit rules (global CLAUDE.md) and the ${skill} skill.`,
    '- Vendored paths are listed in `.claude/vendored.txt`; the kit guard blocks edits there (rule E09).',
    '- Production deploys and production data changes need explicit approval (rule E08).',
    '- Current state and history: [HANDOFF.md](HANDOFF.md).', KE].join('\n');
}
const skillOf = (text) => (text.match(/skill=([\w-]+)/) || text.match(/and the ([\w-]+) skill/) || [, 'other-stack'])[1];
function refreshProjectMd(text, { adopt = false } = {}) {
  const i = text.indexOf(PS), j = i >= 0 ? text.indexOf(KE, i) : -1;
  if (i >= 0 && j > i) { const next = text.slice(0, i) + projectBlock(skillOf(text.slice(i, j))) + text.slice(j + KE.length); return { kind: 'marked', next }; }
  if (text.includes('{{KIT_BLOCK}}')) return { kind: 'placeholder', next: text.replace('{{KIT_BLOCK}}', projectBlock(skillOf(text))) };
  if (!/^## OWN vs VENDORED/m.test(text) || !/^## Gate/m.test(text)) return { kind: 'other', next: text };
  if (!adopt) return { kind: 'old', next: text };
  const kept = text.split('\n').filter((l) => !OLD_KIT_LINES.some((re) => re.test(l))).join('\n').trimEnd();
  return { kind: 'old', next: `${kept}\n\n${projectBlock(skillOf(text))}\n` };
}
function projectMds(root) {
  const skip = new Set();
  const files = new Set();
  for (const rel of LS.findRepos(root)) if (!skip.has(rel)) for (const f of ['CLAUDE.md', '.claude/CLAUDE.md']) { const p = path.join(root, rel, f); if (exists(p)) files.add(p); }
  try { for (const d of fs.readdirSync(root)) { const p = path.join(root, d, 'CLAUDE.md'); if (exists(p) && !skip.has(d)) files.add(p); } } catch {}
  return [...files].sort();
}
// Never touch work in progress: uncommitted edits to the file, or a merge/rebase.
function busyWhy(f) {
  const info = LS.repoInfo(path.dirname(f));
  if (!info) return null;
  const st = git(info.dir, 'status', '--porcelain', '--', path.relative(fs.realpathSync(info.dir), fs.realpathSync(f))).out;
  if (st && !st.startsWith('??')) return 'uncommitted edits';
  const b = LS.busy(info.gitDir);
  if (b) return `git ${b}`;
  return null;
}
function updateProjects() {
  const root = val('--coding-root') || localConfig().codingRoot;
  if (!root || !exists(root)) return ['FAIL coding root not set or not mounted (--coding-root <dir>)'];
  const adopt = new Set(args.filter((a, k) => args[k - 1] === '--adopt').map((a) => path.resolve(a)));
  const n = { updated: [], current: 0, old: [], other: 0, busy: [] };
  for (const f of projectMds(root)) {
    const why = busyWhy(f);
    if (why) { n.busy.push(`${path.relative(root, f)} (${why})`); continue; }
    const cur = readText(f);
    const r = refreshProjectMd(cur, { adopt: adopt.has(f) });
    if (r.kind === 'other') { n.other++; continue; }
    if (r.kind === 'old' && r.next === cur) { n.old.push(f); continue; }
    if (r.next === cur) { n.current++; continue; }
    if (!dry) { backup(f); fs.writeFileSync(f, r.next); }
    n.updated.push(path.relative(root, f));
  }
  const out = [`project CLAUDE.md: ${dry ? 'would update' : 'updated'} ${n.updated.length}, current ${n.current}, not kit-made ${n.other}, old template ${n.old.length}, busy ${n.busy.length}`];
  for (const f of n.busy) out.push(`  busy, try later: ${f}`);
  for (const f of n.updated) out.push(`  ${dry ? 'would update' : 'updated'} ${f}`);
  for (const f of n.old) out.push(`  old template, needs a yes: node ${kitPathFwd}/kit/install.mjs --update-projects --adopt ${f}`);
  return out;
}

// ---------- conflicts ----------
function conflicts() {
  const apply = has('--apply-conflicts') && !dry;
  const ch = scanConflicts(localConfig(), { dry: !apply });
  const out = [`conflicts: ${ch.length} ${apply ? `handled (log: ${CONFLICT_LOG})` : 'found (report only; nothing changed)'}`];
  for (const c of ch.slice(0, 4)) out.push(`  ${c.scope} ${path.basename(path.dirname(c.file)) === 'memory' ? path.basename(path.dirname(path.dirname(c.file))) + '/' : ''}${path.basename(c.file)}: "${c.old.slice(0, 70)}" -> ${c.new.slice(0, 50)}`);
  return out.slice(0, 5);
}

// ---------- skills (master list on main -> this computer) ----------
function skillSync() {
  if (dry) return 'skills: dry run, not synced';
  const r = run(process.execPath, [path.join(KIT, 'scripts', 'skills.mjs'), 'sync'], { timeout: 300000 });
  return r.code === 0 ? (r.out || 'skills: in sync') : `skills: sync problem: ${(r.err || r.out).split('\n')[0]}. Retry: node kit/scripts/skills.mjs sync`;
}

// ---------- machine setup: git ship alias, GitHub credentials, shared paths; removes older kits' jobs ----------
const LS_AGENT = 'in.mithtech.livesync', OLD_AGENT = 'in.mithtech.stignore';
const plistPath = (label) => path.join(HOME, 'Library', 'LaunchAgents', `${label}.plist`);
const SHIP = path.join(KIT, 'scripts', 'ship.mjs').replace(/\\/g, '/');
const GH_CRED = path.join(KIT, 'scripts', 'gh-credential.mjs').replace(/\\/g, '/');
const shipAlias = () => `!node "${SHIP}"`;
const launchctl = (...a) => run('launchctl', a);
function unloadAgent(label) {
  if (!exists(plistPath(label))) return false;
  launchctl('bootout', `gui/${process.getuid()}/${label}`);
  fs.rmSync(plistPath(label), { force: true });
  return true;
}
function machineSetup(cfg) {
  if (dry) return 'machine setup: dry run';
  const notes = [];
  // leftovers of older kits: the live sync job and its files (removed in v2), the v1.3.0 Syncthing ignore job and Git Town flow
  if (process.platform === 'darwin') for (const a of [LS_AGENT, OLD_AGENT]) if (unloadAgent(a)) notes.push(`removed the old job ${a}`);
  for (const n of ['mithtech-livesync.state.json', 'mithtech-livesync.log', 'mithtech-livesync.err.log']) if (exists(path.join(CLAUDE_DIR, n))) { fs.rmSync(path.join(CLAUDE_DIR, n), { force: true }); notes.push(`removed ${n}`); }
  for (const a of ['start', 'sync', 'flow-setup']) if (/flow\.mjs/.test(run('git', ['config', '--global', `alias.${a}`]).out)) run('git', ['config', '--global', '--unset', `alias.${a}`]);
  if (cfg.devicePrefix && run('git', ['config', '--global', 'git-town.branch-prefix']).out === `${cfg.devicePrefix}/`) run('git', ['config', '--global', '--unset', 'git-town.branch-prefix']);
  run('git', ['config', '--global', 'alias.ship', shipAlias()]);
  notes.push('git ship alias');
  // github.com credentials by repo owner (scripts/gh-credential.mjs): git reaches every account's private repos
  if (run('gh', ['--version']).code === 0) {
    const key = 'credential.https://github.com.helper', want = `!node "${GH_CRED}"`;
    const have = run('git', ['config', '--global', '--get-all', key]).out.split('\n');
    const list = helperList(have, want);
    if (have.join('\n') !== list.join('\n')) {
      run('git', ['config', '--global', '--unset-all', key]);
      for (const h of list) run('git', ['config', '--global', '--add', key, h]);
      notes.push('GitHub credentials by repo owner');
    }
    run('git', ['config', '--global', 'credential.https://github.com.useHttpPath', 'true']);
  }
  // CODING_ROOT / SHARED_ROOT for sessions and scripts (paths differ per Mac)
  const s = readJSON(SETTINGS, {});
  const env = { ...(s.env || {}) };
  if (cfg.codingRoot) env.CODING_ROOT = cfg.codingRoot;
  const sharedRoot = LS.sharedRoot(cfg, HOME);
  if (sharedRoot) env.SHARED_ROOT = sharedRoot; else delete env.SHARED_ROOT;
  if (JSON.stringify(env) !== JSON.stringify(s.env || {})) { backup(SETTINGS); writeJSON(SETTINGS, { ...s, env }); notes.push('CODING_ROOT in settings'); }
  return `machine setup: ${notes.join('; ') || 'nothing to change'}`;
}
function machineDoctor() {
  const out = [];
  const ok = (b, m) => out.push(`${b ? 'ok  ' : 'FAIL'} ${m}`);
  ok(run('git', ['config', '--global', 'alias.ship']).out === shipAlias(), 'git ship alias points at this kit');
  const old = [LS_AGENT, OLD_AGENT].filter((a) => exists(plistPath(a)));
  ok(!old.length, old.length ? `old kit job still installed (${old.join(', ')}); run node kit/install.mjs` : 'no old kit jobs');
  return out;
}

// ---------- doctor ----------
function doctor() {
  const cfg = localConfig();
  const out = [];
  const ok = (b, m) => out.push(`${b ? 'ok  ' : 'FAIL'} ${m}`);
  // version vs GitHub
  const tags = git(REPO, 'ls-remote', '--tags', '--refs', 'origin', 'v*').out.split('\n').map((l) => l.split('refs/tags/')[1]).filter((t) => /^v\d+\.\d+\.\d+$/.test(t || '')).sort(semverCmp);
  const newest = tags.at(-1);
  ok(!newest || semverCmp(newest, 'v' + kitVersion()) <= 0, `kit v${kitVersion()}; newest release on GitHub: ${newest || 'none yet'}`);
  // hooks fire on sample input
  const tests = run(process.execPath, [path.join(KIT, 'tests', 'run.mjs'), '--quiet']);
  ok(tests.code === 0, `hook and script tests: ${tests.out.split('\n').pop() || tests.err.split('\n').pop()}`);
  // skills match the master list
  const sk = run(process.execPath, [path.join(KIT, 'scripts', 'skills.mjs'), 'sync', '--dry-run']);
  ok(sk.code === 0 && /in sync/.test(sk.out), `skills ${sk.code === 0 && /in sync/.test(sk.out) ? 'match the master list' : `differ from master: ${sk.out || sk.err}; run node kit/scripts/skills.mjs sync`}`);
  // plugin loaded
  const list = claude('plugin', 'list');
  const loaded = list.out.includes(PLUGIN);
  ok(loaded, `plugin ${PLUGIN} ${loaded ? 'installed' : 'not listed by `claude plugin list`'}`);
  const pv = pluginVersion();
  ok(!loaded || pv === kitVersion(), `plugin cache v${pv || '?'} matches kit v${kitVersion()}${pv === kitVersion() ? '' : ': run node kit/install.mjs --update'}`);
  // the CLI must be logged in for worker sessions (claude -p); the desktop app's login does not carry over
  const auth = run('claude', ['auth', 'status']);
  let authJ = {}; try { authJ = JSON.parse(auth.out); } catch {}
  ok(authJ.loggedIn === true, `claude CLI login: ${authJ.loggedIn ? authJ.authMethod || 'yes' : 'not logged in; run "claude auth login" in a terminal (workers and model checks need it)'}`);
  // models and effort
  const stale = !cfg.lastModelProbe || Date.now() - Date.parse(cfg.lastModelProbe) > 7 * 864e5;
  if ((has('--probe-models') || stale) && authJ.loggedIn) {
    const routing = readJSON(path.join(KIT, 'routing.json'));
    const models = {};
    for (const m of Object.keys(routing.models)) {
      const r = run('claude', ['-p', 'Reply with OK only.', '--model', m, '--max-turns', '1', '--output-format', 'json'], { timeout: 90000 }); // no --bare: it skips the claude.ai (OAuth) login
      let j = {}; try { j = JSON.parse(r.out); } catch {}
      models[m] = r.code === 0 && !j.is_error;
    }
    const remap = {};
    const order = ['fable', 'opus', 'sonnet', 'haiku'];
    for (const m of order) if (!models[m]) remap[m] = order.slice(order.indexOf(m) + 1).find((x) => models[x]) || 'sonnet';
    if (!cfg.allowFable) remap.fable = remap.fable || (models.opus ? 'opus' : remap.opus);
    cfg.models = Object.fromEntries(Object.entries(models).map(([m, b]) => [m, b ? routing.effortLevels : []]));
    cfg.modelRemap = remap; cfg.lastModelProbe = new Date().toISOString();
    if (!dry) saveLocalConfig(cfg);
  }
  const avail = Object.entries(cfg.models || {}).filter(([, e]) => e.length).map(([m]) => m);
  ok(avail.length > 0, `models: ${avail.join(', ') || 'none probed'}; effort low..max; remap ${JSON.stringify(cfg.modelRemap || {})}`);
  const routeBad = checkRouting(readJSON(path.join(KIT, 'routing.json'), {}), cfg);
  ok(routeBad.length === 0, routeBad.length ? `routing.json: ${routeBad.join('; ')}` : 'routing.json: every route, floor, ladder step and agent has a known model and effort');
  // gh login and git identity
  const gh = run('gh', ['auth', 'status']);
  const ghUser = (gh.out + gh.err).match(/account (\S+)[^\n]*\n[^\n]*\n\s*- Active account: true/)?.[1] || (gh.out + gh.err).match(/account (\S+)/)?.[1];
  const slug = git(REPO, 'remote', 'get-url', 'origin').out.replace(/^https:\/\/github.com\/|^git@github.com:|\.git$/g, '');
  const push = gh.code === 0 ? run('gh', ['api', `repos/${slug}`, '--jq', '.permissions.push']).out : '';
  ok(gh.code === 0, `gh login: ${gh.code === 0 ? `${ghUser || 'yes'}; push access to ${slug}: ${push === 'true' ? 'yes' : 'no (lessons are saved locally until an account with access is active)'}` : 'not logged in (run gh auth login)'}`);
  const email = git(REPO, 'config', 'user.email').out, name = git(REPO, 'config', 'user.name').out;
  ok(!!name && /users\.noreply\.github\.com$/.test(email), `git identity: ${name || '(no name)'} <${email ? email.replace(/^[^@]{0,3}[^@]*@/, (m) => m.slice(0, 3) + '...@') : 'none'}>${/noreply/.test(email) ? '' : ' (use your GitHub noreply email for kit commits)'}`);
  // rules in sync, JSON valid
  const rc = run(process.execPath, [path.join(KIT, 'scripts', 'rules.mjs'), '--check']);
  ok(rc.code === 0, `RULES.md and skill rule blocks ${rc.code === 0 ? 'in sync' : 'stale: ' + rc.err}`);
  ok(exists(GLOBAL_MD) && readText(GLOBAL_MD).includes(KS), 'global CLAUDE.md has the kit block');
  out.push(...machineDoctor());
  out.push(...conflicts());
  return out;
}

// ---------- uninstall ----------
function uninstall() {
  const m = readJSON(MANIFEST, { backups: [], created: [], added: { allow: [], deny: [], ask: [] } });
  claude('plugin', 'uninstall', PLUGIN, '--scope', 'user', '-y');
  claude('plugin', 'marketplace', 'remove', MKT);
  const s = readJSON(SETTINGS, {});
  backup(SETTINGS);
  for (const k of ['allow', 'deny', 'ask']) if (s.permissions?.[k]) s.permissions[k] = s.permissions[k].filter((r) => !(m.added?.[k] || []).includes(r));
  if (m.statusLine && /mithtech|statusline\.mjs/.test(s.statusLine?.command || '')) delete s.statusLine;
  if (s.enabledPlugins) delete s.enabledPlugins[PLUGIN];
  if (s.extraKnownMarketplaces) delete s.extraKnownMarketplaces[MKT];
  writeJSON(SETTINGS, s);
  const md = readText(GLOBAL_MD);
  if (md.includes(KS)) {
    const rest = (md.slice(0, md.indexOf(KS)) + md.slice(md.indexOf(KE) + KE.length)).trim();
    if (!rest && m.created.includes(GLOBAL_MD)) fs.rmSync(GLOBAL_MD); else fs.writeFileSync(GLOBAL_MD, rest + '\n');
  }
  if (exists(LOCAL_CFG)) fs.rmSync(LOCAL_CFG);
  return [`kit removed: plugin, ${Object.values(m.added || {}).flat().length} permission rule(s), CLAUDE.md block. No older settings file is restored.`, 'Backups (*.bak-<date>) are kept. Restart Claude Code.'];
}

// ---------- rollback: the previous release tag, then its own installer ----------
function rollback() {
  const cur = `v${kitVersion()}`;
  const tags = git(REPO, 'tag', '--list', 'v*').out.split('\n').filter((t) => /^v\d+\.\d+\.\d+$/.test(t)).sort(semverCmp);
  const prev = tags.filter((t) => semverCmp(t, cur) < 0).at(-1);
  if (!prev) return [`FAIL no release tag older than ${cur} in ${REPO}`];
  if (git(REPO, 'status', '--porcelain', '--untracked-files=no').out) return [`FAIL ${REPO} has uncommitted changes; commit or stash them first`];
  if (dry) return [`rollback: would move ${cur} -> ${prev} and re-install`];
  const co = git(REPO, 'checkout', '--quiet', '--detach', prev);
  if (co.code !== 0) return [`FAIL checkout ${prev}: ${co.err.split('\n')[0]}`];
  const inst = run(process.execPath, [path.join(REPO, 'kit', 'install.mjs'), '--update', '--quiet'], { timeout: 120000 });
  return [inst.code === 0 ? `rolled back ${cur} -> ${prev}. Restart Claude Code. Return to the newest release with: node kit/scripts/update.mjs --apply` : `FAIL files are at ${prev}, but its installer failed: run node kit/install.mjs --update`];
}

// ---------- main ----------
const nodeMajor = Number(process.versions.node.split('.')[0]);
if (nodeMajor < 20) { console.error(`Node ${process.versions.node} is too old; install Node 20 or newer.`); process.exit(1); }
if (!exists(CLAUDE_DIR)) fs.mkdirSync(CLAUDE_DIR, { recursive: true });

let out = [];
if (has('--uninstall')) out = uninstall();
else if (has('--rollback')) out = rollback();
else if (has('--update-projects')) out = updateProjects();
else if (has('--doctor')) { ensureLocalConfig(); out = doctor(); }
else {
  const cfg = ensureLocalConfig();
  out.push(`kit v${kitVersion()} on ${cfg.machine} (${process.platform}); coding root ${cfg.codingRoot}`);
  out.push(`${installPlugin(has('--update'))}; ${mergeSettings()}; ${writeGlobalMd()}`);
  out.push(...conflicts());
  out.push(machineSetup(cfg));
  out.push(skillSync());
}
if (!quiet || out.some((l) => l.startsWith('FAIL'))) console.log(out.join('\n'));
if (!has('--doctor') && !has('--uninstall') && !has('--rollback') && !has('--update-projects') && !quiet) {
  const shown = REPO.startsWith(HOME + path.sep) ? `~/${path.relative(HOME, REPO).split(path.sep).join('/')}` : kitPathFwd;
  console.log([
    '',
    'ONE STEP FOR YOU: the kit cannot edit your account instructions.',
    'Open the Claude app: Settings > Your Claude > Instructions. Remove any older Mithtech kit lines there, then paste these two lines:',
    '',
    '    Follow the Mithtech kit rules in ~/.claude/CLAUDE.md (installed from mithtech/mithtech-claude-kit).',
    `    If they are missing, ask me to run: node ${shown}/kit/install.mjs`,
    '',
    'That page is shared by all your Macs. If another Mac keeps the kit in a different folder, add one "ask me to run" line per Mac.',
    'Then restart Claude Code.',
  ].join('\n'));
}
process.exit(out.some((l) => l.startsWith('FAIL')) ? 1 : 0);
