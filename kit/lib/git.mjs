// Git, secret-name and shared-folder helpers used by git ship, the secrets script and the installer.
// Pure Node, no dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const SKIP_DIRS = new Set(['node_modules', '.venv', 'venv', 'env', 'target', '.next', '.turbo', '.dart_tool', '.gradle', 'Pods',
  '__pycache__', '.stversions', '.stfolder', '.Trash', '.Trashes', '.Spotlight-V100', '.cache', '.git']);

// ---------- secrets and big files ----------
const SECRET_NAME = /^(\.env(\..+)?|.+\.(pem|key|p12|pfx|keystore|jks|ppk)|id_(rsa|dsa|ecdsa|ed25519)|\.netrc|\.pypirc|service[-_]account.*\.json)$/i;
const SECRET_OK = /^\.env\.(example|sample|template|dist|defaults)$/i;
const SECRET_WORD = /(secret|credential|passwd|password|token|apikey|api[-_]key)/i;
const DATA_EXT = /(\.(json|txt|ya?ml|toml|ini|conf|cfg|env|csv|xml|plist|properties)|^[^.]+)$/i;
const SECRET_CONTENT = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\bgh[pousr]_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{50,}|\bAKIA[0-9A-Z]{16}\b|\bsk-ant-[A-Za-z0-9_-]{20,}|\bsk_live_[A-Za-z0-9]{20,}|\bxox[baprs]-[A-Za-z0-9-]{10,}|_authToken\s*=\s*[^\s$]/;

export function secretName(rel) {
  const b = path.basename(rel);
  if (SECRET_OK.test(b)) return false;
  return SECRET_NAME.test(b) || (SECRET_WORD.test(b) && DATA_EXT.test(b));
}
// Why a changed file must not be committed, or null.
export function refuseReason(rel, abs, st, maxMB = 50) {
  if (secretName(rel)) return 'looks like a secret (name)';
  if (st.size > maxMB * 1024 * 1024) return `larger than ${maxMB} MB`;
  if (st.size < 1024 * 1024) {
    try {
      const buf = fs.readFileSync(abs);
      if (!buf.subarray(0, 8192).includes(0) && SECRET_CONTENT.test(buf.toString('utf8'))) return 'contains a key or token';
    } catch {}
  }
  return null;
}

// ---------- git helpers ----------
const GIT_ENV = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_EDITOR: 'true', GIT_MERGE_AUTOEDIT: 'no' };
export function g(cwd, ...a) {
  const r = spawnSync('git', a, { cwd, encoding: 'utf8', timeout: 180000, env: GIT_ENV, maxBuffer: 256 << 20 });
  return { code: r.status ?? 1, out: (r.stdout || '').replace(/\s+$/, ''), err: (r.stderr || '').trim() };
}
const exists = (p) => { try { fs.accessSync(p); return true; } catch { return false; } };
const norm = (p) => p.split(path.sep).join('/');

export function repoInfo(dir) {
  const gd = g(dir, 'rev-parse', '--absolute-git-dir');
  if (gd.code) return null;
  const common = g(dir, 'rev-parse', '--path-format=absolute', '--git-common-dir').out;
  const top = g(dir, 'rev-parse', '--show-toplevel').out;
  return { dir: top, gitDir: gd.out, mainTop: path.basename(common) === '.git' ? path.dirname(common) : top,
    linked: path.resolve(gd.out) !== path.resolve(common), branch: g(dir, 'symbolic-ref', '--quiet', '--short', 'HEAD').out || null };
}
export function busy(gitDir) {
  return ['rebase-merge', 'rebase-apply', 'MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'BISECT_LOG', 'index.lock'].find((f) => exists(path.join(gitDir, f))) || null;
}

// ---------- repos and registry ----------
// Every folder under root that holds a .git; stops at a repo root; skips worktree containers.
export function findRepos(root, { maxDepth = 8, worktrees = false } = {}) {
  const found = [];
  const walk = (dir, depth) => {
    let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    if (dir !== root && ents.some((e) => e.name === '.git')) { found.push(norm(path.relative(root, dir))); return; }
    if (depth >= maxDepth) return;
    for (const e of ents) {
      if (!e.isDirectory() || e.isSymbolicLink() || SKIP_DIRS.has(e.name)) continue;
      if (!worktrees && (e.name.endsWith('-worktrees') || e.name === '.worktrees')) continue;
      walk(path.join(dir, e.name), depth + 1);
    }
  };
  walk(root, 0);
  return found.sort();
}

// Path of one Syncthing folder by id (for example "default"), or null.
export function syncthingFolder(home, id) {
  for (const f of [path.join(home, 'Library', 'Application Support', 'Syncthing', 'config.xml'), path.join(home, '.local', 'state', 'syncthing', 'config.xml'), path.join(home, '.config', 'syncthing', 'config.xml')]) {
    let x; try { x = fs.readFileSync(f, 'utf8'); } catch { continue; }
    for (const m of x.matchAll(/<folder\b[^>]*>/g)) {
      const fid = (m[0].match(/\bid="([^"]*)"/) || [])[1], fp = (m[0].match(/\bpath="([^"]*)"/) || [])[1];
      if (fid === id && fp) return fp.replace(/^~(?=\/)/, home);
    }
  }
  return null;
}
// Shared sync data lives in one subfolder of the Syncthing "default" folder, on every Mac.
export const SHARED_SUBDIR = '0000.codesync';
export function defaultSharedRoot(home) {
  const d = syncthingFolder(home, 'default');
  return d ? path.join(d, SHARED_SUBDIR) : null;
}
// Shared root: an explicit path in the local config, else <Syncthing "default" folder>/0000.codesync.
export const sharedRoot = (cfg = {}, home) => cfg.sharedRoot || defaultSharedRoot(home) || process.env.SHARED_ROOT || null;

// Gate stamp: written after the project's gate passes; the guard reads it before a deploy (rule E08).
export const GATE_STAMP = 'kit-gate-pass';
export function stampGate(dir) {
  const info = repoInfo(dir);
  if (!info) return null;
  const stamp = { head: g(dir, 'rev-parse', 'HEAD').out, at: new Date().toISOString() };
  fs.writeFileSync(path.join(info.gitDir, GATE_STAMP), JSON.stringify(stamp) + '\n');
  return stamp;
}
