// Decision logic for the PreToolUse guard hook. Pure function of the hook input, plus git and files.
import fs from 'node:fs';
import path from 'node:path';
import { KIT, readJSON, readText, globToRegex, findUp, git, localConfig, HOME } from './common.mjs';

const R = readJSON(path.join(KIT, 'hooks', 'guard-rules.json'), {});
const rx = (s) => new RegExp(s, 'i');
const norm = (p) => p.replace(/\\/g, '/');

// ---------- secrets: matched against file paths only, never against command text ----------
const SECRET = (R.secretPaths || []).map((r) => ({ re: rx(r.re), why: r.why }));
const SECRET_OK = R.secretPathAllow ? rx(R.secretPathAllow) : null;
export function secretWhy(p) {
  const s = norm(String(p || ''));
  if (!s || (SECRET_OK && SECRET_OK.test(s))) return null;
  const hit = SECRET.find((r) => r.re.test(s));
  return hit ? hit.why : null;
}

// ---------- protected sites: real data; no command may touch them ----------
const protectedSites = (cfg) => [...new Set([...(R.protectedSites || []), ...(cfg.protectedSites || [])])];
const protectedIn = (text, cfg) => protectedSites(cfg).find((s) => new RegExp(`(^|[/\\s'"=])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[/\\s'"])`).test(text));

export function decide(input) {
  const tool = input.tool_name || '';
  const ti = input.tool_input || {};
  const cwd = input.cwd || process.cwd();
  const cfg = localConfig();
  if (tool === 'Bash') return bash(String(ti.command || ''), cwd, cfg);
  const file = ti.file_path || ti.notebook_path || ti.path || '';
  if (['Read', 'Grep', 'Glob', 'Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
    const abs = norm(path.resolve(cwd, file || '.'));
    const why = secretWhy(abs) || (tool === 'Glob' && secretWhy(norm(String(ti.pattern || ti.glob || ''))));
    if (why) return deny(why);
    if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool) && file) {
      const site = protectedSites(cfg).find((s) => abs.includes(`/sites/${s}/`));
      if (site) return deny(`${site} is a protected site (real data); its files are never edited`);
      return edit(abs, cwd);
    }
  }
  return null;
}

// Commands that run text again (sh -c, eval, ssh …) are checked on the raw text, conservatively.
const REEVAL = /\b(sh|bash|zsh|dash|fish)\s+(-\w+\s+)*-c\b|\beval\b|\bxargs\b|\bssh\b|\bsource\b|(^|[\s;&|])\.\s|\bwatch\b|\bparallel\b/;
const WRAPPERS = new Set(['sudo', 'env', 'command', 'time', 'nohup', 'exec', 'nice']);
const SPLIT = /&&|\|\||[;&|\n()`{}]|\$\(/;

// Quoted text and here-doc bodies are data, not commands: drop multi-word strings, keep one-word ones as words.
function structural(cmd) {
  let s = cmd.replace(/<<-?\s*(['"]?)([\w.-]+)\1[^\n]*\n[\s\S]*?\n\s*\2\s*(?=\n|$)/g, ' ');
  return s.replace(/\$'(?:\\.|[^'\\])*'|'([^']*)'|"((?:\\.|[^"\\])*)"/g, (m, a, b) => {
    const v = a ?? b ?? '';
    return v && !/\s/.test(v) ? v : "''";
  });
}
// Split into simple commands; follow `cd DIR` so later git calls use the right repo.
function commands(cmd, cwd) {
  const out = [];
  let dir = cwd;
  for (const seg of structural(cmd).split(SPLIT)) {
    let w = seg.trim().split(/\s+/).filter(Boolean);
    while (w.length && (/^\w+=/.test(w[0]) || WRAPPERS.has(w[0]))) w.shift();
    if (!w.length) continue;
    if (w[0] === 'cd' && w[1]) { dir = path.resolve(dir, w[1].replace(/^~(?=\/|$)/, HOME)); continue; }
    out.push({ w, dir });
  }
  return out;
}
const base = (w0) => w0.split('/').pop();
const expand = (p, dir) => norm(path.resolve(dir, p.replace(/^~(?=\/|$)/, HOME)));

// git: skip global options; returns { sub, args, dir } or null.
function gitCall({ w, dir }) {
  if (base(w[0]) !== 'git') return null;
  let i = 1, d = dir;
  while (i < w.length && w[i].startsWith('-')) {
    if (w[i] === '-C' && w[i + 1]) { d = path.resolve(d, w[i + 1]); i += 2; }
    else if (['-c', '--git-dir', '--work-tree', '--namespace'].includes(w[i])) i += 2;
    else i++;
  }
  return { sub: w[i], args: w.slice(i + 1), dir: d };
}
// Force-push and --all/--mirror are blocked (rule E07). Pushes to main are allowed (pending_work/push-main-block.md).
function gitPush(c) {
  const g = gitCall(c);
  if (!g || g.sub !== 'push') return null;
  if (g.args.some((a) => /^--force(-with-lease|-if-includes)?(=|$)/.test(a) || /^-[a-zA-Z]*f[a-zA-Z]*$/.test(a) || /^\+/.test(a))) return deny('force-push is blocked (rule E07)');
  if (g.args.some((a) => a === '--all' || a === '--mirror')) return deny('push --all/--mirror is blocked (rule E07)');
  return null;
}
// Syncthing conflict copies (*.sync-conflict-*) never go into git: block git add/commit that would stage one.
function syncConflict(c) {
  const g = gitCall(c);
  if (!g || (g.sub !== 'add' && g.sub !== 'commit')) return null;
  const { sub, args, dir: d } = g;
  const why = 'a *.sync-conflict-* file would be committed; merge it by hand and delete it first';
  if (args.some((a) => /sync-conflict/i.test(a))) return deny(why);
  const broad = sub === 'add' ? args.some((a) => ['-A', '--all', '.', '-u', '--update', ':/'].includes(a) || /\*/.test(a))
    : args.some((a) => /^-[a-zA-Z]*a[a-zA-Z]*$/.test(a) || a === '--all');
  const staged = git(d, 'diff', '--cached', '--name-only').out;
  if (sub === 'commit' && /sync-conflict/i.test(staged)) return deny(why);
  if (broad && /sync-conflict/i.test(git(d, 'status', '--porcelain', '--untracked-files=all').out)) return deny(why);
  return null;
}
// Commands that can destroy uncommitted or unpushed work always ask first.
function destructive(c) {
  const g = gitCall(c);
  if (g) {
    const a = g.args;
    const flag = (re) => a.some((x) => re.test(x));
    if (g.sub === 'reset' && a.includes('--hard')) return ask('git reset --hard discards uncommitted work');
    if (g.sub === 'clean' && !flag(/^(-[a-zA-Z]*n[a-zA-Z]*|--dry-run)$/)) return ask('git clean deletes untracked files');
    if (g.sub === 'stash' && ['drop', 'clear'].includes(a[0])) return ask(`git stash ${a[0]} deletes stashed work`);
    if (g.sub === 'branch' && (flag(/^-[a-zA-Z]*D[a-zA-Z]*$/) || (flag(/^(-d|--delete)$/) && flag(/^(-f|--force)$/)))) return ask('git branch -D deletes an unmerged branch');
    if (g.sub === 'checkout' && (a.includes('--') || a.includes('.') || flag(/^(-f|--force)$/))) return ask('git checkout over files discards uncommitted work');
    if (g.sub === 'restore' && !(a.includes('--staged') && !a.includes('--worktree'))) return ask('git restore discards uncommitted work');
    if (g.sub === 'worktree' && a[0] === 'remove' && flag(/^(-f|--force)$/)) return ask('git worktree remove --force discards uncommitted work');
    return null;
  }
  if (base(c.w[0]) === 'rm' && c.w.slice(1).some((x) => /^-[a-zA-Z]*[rR][a-zA-Z]*$/.test(x) || x === '--recursive')) {
    const safe = R.rmSafeTargets ? rx(R.rmSafeTargets) : null;
    const risky = c.w.slice(1).filter((x) => !x.startsWith('-')).find((t) => {
      if (/^(\.|\.\.|\*|~|\/)$/.test(t) || /(^|\/)\.\.(\/|$)/.test(t) || /(^|\/)\.git(\/|$)/.test(t)) return true;
      const abs = expand(t, c.dir);
      if (safe && safe.test(abs)) return false;
      return /\$/.test(t) || !abs.startsWith(norm(c.dir) + '/');
    });
    if (risky) return ask(`rm -r of ${risky} is outside the working folder or a rebuildable folder`);
  }
  return null;
}
// Reading a secret file: the files a command reads are checked, not its text (a search for ".env" is fine).
const READERS = new Set(['cat', 'less', 'more', 'head', 'tail', 'bat', 'nl', 'strings', 'xxd', 'od', 'grep', 'egrep', 'fgrep', 'rg', 'ag', 'awk', 'sed', 'cp', 'scp', 'rsync', 'source', '.', 'base64', 'open', 'code', 'jq', 'yq', 'cut', 'sort', 'diff', 'vi', 'vim', 'nano']);
const PATTERN_FIRST = new Set(['grep', 'egrep', 'fgrep', 'rg', 'ag', 'awk', 'sed', 'jq', 'yq']);
function secretRead({ w, dir }) {
  const files = [];
  // input redirects count for every command
  w.forEach((x, k) => {
    if (x === '<' && w[k + 1]) files.push(w[k + 1]);
    else if (/^<[^<(]/.test(x)) files.push(x.slice(1));
  });
  const cmd = base(w[0]);
  if (READERS.has(cmd)) {
    let skipPattern = PATTERN_FIRST.has(cmd);
    for (let k = 1; k < w.length; k++) {
      const x = w[k];
      if (x === '<' ) { k++; continue; }
      if (['-e', '--regexp', '-f', '--file', '-g', '--glob', '-t', '--type', '-A', '-B', '-C', '-m', '-n', '-c'].includes(x) && PATTERN_FIRST.has(cmd) && cmd !== 'sed') { if (x === '-e' || x === '--regexp') skipPattern = false; if (['-e', '--regexp', '-f', '--file', '-g', '--glob', '-t', '--type', '-A', '-B', '-C', '-m'].includes(x)) k++; continue; }
      if (cmd === 'sed' && (x === '-e' || x === '-f')) { skipPattern = false; k++; continue; }
      if (x.startsWith('-') || x.startsWith('<')) continue;
      if (skipPattern) { skipPattern = false; continue; }
      files.push(x);
    }
  }
  for (const f of files) {
    const why = secretWhy(expand(f, dir));
    if (why) return deny(why);
  }
  return null;
}
// Dumping the whole environment prints every secret in it. A named variable (printenv HOME) is fine.
function envDump(cmd) {
  for (const seg of structural(cmd).split(SPLIT)) {
    if (/^(printenv|env|set|export\s+-p|declare\s+-x)$/.test(seg.trim())) return deny('dumping the whole environment is blocked; it may contain secrets (rule E10)');
  }
  return null;
}

// Newest backup of a site, in minutes, or null when none is found.
function backupAgeMin(dir, site) {
  const apps = findUp(dir, 'sites/apps.txt');
  if (!apps) return null;
  const b = path.join(path.dirname(apps), site, 'private', 'backups');
  let newest = 0;
  try { for (const f of fs.readdirSync(b)) newest = Math.max(newest, fs.statSync(path.join(b, f)).mtimeMs); } catch { return null; }
  return newest ? (Date.now() - newest) / 60000 : null;
}
// bench site commands. Protected sites: nothing but a backup (which asks). Migrate: dev sites only, and
// pre-approved only when a fresh backup exists (rule E28). Dev-site backup and run-tests are pre-approved.
const SITE_WRITES = new Set(['execute', 'console', 'mariadb', 'postgres', 'set-config', 'set-admin-password', 'install-app', 'uninstall-app', 'remove-from-installed-apps', 'run-patch', 'import-doc', 'data-import', 'clear-cache', 'clear-website-cache', 'reload-doc', 'reload-doctype', 'partial-restore', 'trim-database', 'trim-tables', 'run-tests', 'run-ui-tests', 'migrate', 'reinstall', 'restore', 'drop-site']);
function benchSite({ w, dir }, cfg) {
  if (base(w[0]) !== 'bench') return null;
  w = w.flatMap((x) => (x.startsWith('--site=') ? ['--site', x.slice(7)] : [x]));
  const prot = protectedSites(cfg);
  const si = w.indexOf('--site');
  const site = si >= 0 ? w[si + 1] : null;
  const sub = w.filter((x, k) => !x.startsWith('-') && k > 0 && k !== si + 1)[0];
  const hit = w.find((x) => prot.includes(x));
  if (hit) return sub === 'backup' ? ask(`backup of the protected site ${hit}`) : deny(`${hit} is a protected site (real data); no bench command may touch it`);
  if (site === 'all' && prot.length && sub !== 'backup') return deny(`--site all includes the protected site ${prot[0]}; name the site`);
  const isDev = site && (rx(R.devSitePattern).test(site) || (cfg.devSites || []).includes(site));
  if (sub === 'migrate') {
    if (!site) return ask('bench migrate without --site runs on the default site or every site; name the site');
    if (!isDev) return deny(`migrate on non-dev site ${site} is blocked (rule F22)`);
    const age = backupAgeMin(dir, site);
    const limit = R.backupFreshMinutes || 30;
    if (age === null || age > limit) return ask(`no backup of ${site} in the last ${limit} minutes; run bench --site ${site} backup first (rule E28)`);
    return { decision: 'allow', reason: `Mithtech kit: migrate on dev site ${site}; backup is ${Math.round(age)} minutes old.` };
  }
  if (isDev && ['backup', 'run-tests'].includes(sub)) return { decision: 'allow', reason: `Mithtech kit: ${sub} on dev site ${site}.` };
  if (site && !isDev && SITE_WRITES.has(sub)) return ask(`bench ${sub} on non-dev site ${site}`);
  return null;
}
// Shell commands that change files under a protected site's folder.
function protectedFiles({ w }, cfg) {
  if (!['rm', 'mv', 'cp', 'truncate', 'chmod', 'chown', 'tar', 'rsync', 'mysql', 'mariadb', 'psql', 'mysqldump'].includes(base(w[0]))) return null;
  const hit = protectedIn(w.join(' '), cfg);
  return hit ? deny(`${hit} is a protected site (real data); this command names it`) : null;
}

// Rule E08: a deploy runs unasked only with a key file in the project folder and a fresh gate pass.
// Key files are found by name; they are never opened.
export function deployReady(cwd) {
  const D = R.deploy || {};
  const top = git(cwd, 'rev-parse', '--show-toplevel').out;
  if (!top) return { ok: false, why: 'not inside a git repo' };
  const name = rx(D.keyName || '^$');
  const key = (D.keyDirs || ['']).some((d) => { try { return fs.readdirSync(path.join(top, d)).some((f) => name.test(f) && !/\.pub$/i.test(f)); } catch { return false; } });
  if (!key) return { ok: false, why: 'no SSH key file in the project folder' };
  const stamp = readJSON(path.join(git(cwd, 'rev-parse', '--absolute-git-dir').out, 'kit-gate-pass'), null);
  if (!stamp?.head) return { ok: false, why: 'no gate pass recorded; run node <kit>/scripts/gate.mjs' };
  if (stamp.head !== git(cwd, 'rev-parse', 'HEAD').out) return { ok: false, why: 'the gate passed on another commit; run it again' };
  const limit = D.gateFreshMinutes ?? 120;
  if (Date.now() - Date.parse(stamp.at) > limit * 60e3) return { ok: false, why: `the gate pass is older than ${limit} minutes; run it again` };
  if (git(cwd, 'status', '--porcelain', '--untracked-files=no').out) return { ok: false, why: 'uncommitted changes since the gate passed' };
  return { ok: true };
}

function bash(cmd, cwd, cfg) {
  const raw = REEVAL.test(cmd);
  const dump = envDump(cmd);
  if (dump) return dump;
  if (raw) {
    for (const r of R.secretRaw || []) if (rx(r.re).test(cmd)) return deny(r.why);
    for (const r of R.gitPushRaw || []) if (rx(r.re).test(cmd)) return deny(r.why);
    const hit = protectedIn(cmd, cfg);
    if (hit && /\bbench\b/.test(cmd)) return deny(`${hit} is a protected site (real data); no bench command may touch it`);
  }
  let allow = null, wait = null;
  const cmds = commands(cmd, cwd);
  for (const c of cmds) {
    const d = secretRead(c) || gitPush(c) || syncConflict(c) || benchSite(c, cfg) || protectedFiles(c, cfg) || destructive(c);
    if (d && d.decision === 'deny') return d;
    if (d && d.decision === 'ask') wait = wait || d;
    if (d && d.decision === 'allow') allow = allow || d;
  }
  if (wait) return wait;
  if (raw && /\bbench\b[^;&|\n]*\bmigrate\b/.test(cmd)) return ask('bench migrate inside a nested shell; check the site');
  if (/NODE_ENV=production[^;&|\n]*medusa\s+db:(migrate|sync)|medusa\s+db:(migrate|sync)[^;&|\n]*--production/.test(cmd)) return deny('production Medusa migrations are blocked');
  // a remote command is quoted text: for ssh, check the whole command, quotes included
  const plain = structural(cmd);
  const text = /(^|[\s;&|(])ssh\s/.test(plain) ? cmd : plain;
  const dep = R.deploy?.re && rx(R.deploy.re).test(text) ? deployReady(cwd) : null;
  // database, publish and infrastructure asks win over a ready deploy
  for (const r of R.bashAsk || []) if (rx(r.re).test(text)) return ask(r.why);
  if (dep && !dep.ok) return ask(`a deploy needs your yes here: ${dep.why} (rule E08)`);
  if (!dep) for (const p of cfg.prodPatterns || []) if (rx(p).test(cmd)) return ask(`touches a production target (${p})`);
  // pre-approve only a single plain command, never one chained with others
  return allow && cmds.length === 1 && !raw ? allow : null;
}

function edit(abs, cwd) {
  const top = norm(git(path.dirname(abs), 'rev-parse', '--show-toplevel').out || cwd);
  const rel = abs.startsWith(top + '/') ? abs.slice(top.length + 1) : abs;
  for (const g of R.alwaysVendored || []) if (globToRegex(g).test(abs)) return deny(`${rel} is vendored/generated; never edit it (rule E09)`);
  const vend = findUp(path.dirname(abs), '.claude/vendored.txt');
  if (vend) {
    const root = norm(path.dirname(path.dirname(vend)));
    const r2 = abs.startsWith(root + '/') ? abs.slice(root.length + 1) : abs;
    for (const line of lines(vend)) if (globToRegex(line).test(r2)) return deny(`${r2} is vendored (${line}); never edit it (rule E09)`);
  }
  // worker sessions: owns.txt at the worktree root limits edits
  const owns = path.join(top, '.claude', 'owns.txt');
  if (fs.existsSync(owns)) {
    const L = lines(owns);
    const contracts = L.filter((l) => l.startsWith('contract:')).map((l) => l.slice(9).trim());
    const owned = L.filter((l) => !l.startsWith('contract:'));
    if (contracts.some((g) => globToRegex(g).test(rel))) return deny(`${rel} is a contract file; workers never edit contracts`);
    if (rel.startsWith('.claude/tasks/')) return null; // status and questions
    if (!owned.some((g) => globToRegex(g).test(rel))) return deny(`${rel} is outside this unit's owned files (.claude/owns.txt); write a question instead`);
  }
  return null;
}

const lines = (f) => readText(f).split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const deny = (why) => ({ decision: 'deny', reason: `Mithtech kit: ${why}.` });
const ask = (why) => ({ decision: 'ask', reason: `Mithtech kit: ${why}.` });
export const _home = HOME;
