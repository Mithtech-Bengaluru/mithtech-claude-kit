// Tests for git ship, the secrets script, GitHub credentials and the shared-folder helpers. Temp dirs only.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { KIT } from '../lib/common.mjs';
import * as L from '../lib/git.mjs';
import { findGate, prBody, forgejoRepo, forgejoShip } from '../scripts/ship.mjs';
import { adopt, link } from '../scripts/secrets.mjs';
import { pickAccount, parseCred, envToken, helperList } from '../scripts/gh-credential.mjs';

export async function gitTests(t, tmp, baseEnv) {
  const T = path.join(tmp, 'gitt');
  fs.mkdirSync(T, { recursive: true });
  const git = (cwd, ...a) => { const r = spawnSync('git', a, { cwd, encoding: 'utf8' }); return { code: r.status, out: (r.stdout || '').trim(), err: r.stderr }; };
  const ident = (d) => { git(d, 'config', 'user.name', 'Test'); git(d, 'config', 'user.email', 'test@example.com'); git(d, 'config', 'commit.gpgsign', 'false'); };
  const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
  // remote with main, two "Macs" (roots), a repo in each
  const src = path.join(T, 'src');
  git(T, 'init', '-q', '-b', 'main', src); ident(src);
  write(path.join(src, 'a.txt'), 'line1\n'); write(path.join(src, '.gitignore'), '.next/\ndata.db\n');
  git(src, 'add', '-A'); git(src, 'commit', '-q', '-m', 'init');
  const bare = path.join(T, 'proj.git');
  git(T, 'clone', '-q', '--bare', src, bare);
  const air = path.join(T, 'air'), mini = path.join(T, 'mini'), shared = path.join(T, 'shared');
  const A = path.join(air, 'proj'), M = path.join(mini, 'proj');
  fs.mkdirSync(air); fs.mkdirSync(mini); fs.mkdirSync(shared);
  git(air, 'clone', '-q', bare, A); git(mini, 'clone', '-q', bare, M); ident(A); ident(M);
  const mainSha = git(bare, 'rev-parse', 'main').out;

  const cfgDir = path.join(T, 'claude'); fs.mkdirSync(cfgDir);
  const env = { ...baseEnv, CLAUDE_CONFIG_DIR: cfgDir, MITHTECH_NO_NOTIFY: '1', CODING_ROOT: '', SHARED_ROOT: '' };

  t('secret name rules', L.secretName('.env') && L.secretName('certs/server.pem') && L.secretName('token.json') && !L.secretName('reset-password.tsx') && !L.secretName('secrets.mjs') && !L.secretName('.env.sample'));

  // secrets: adopt into Shared, link on the other Mac
  write(path.join(A, '.env'), 'SECRET=1\n');
  const ad = adopt(A, air, shared);
  const stored = path.join(shared, 'secrets', 'proj', '.env');
  t('secrets: adopt moves .env to Shared and links it back', ad.moved.join() === '.env' && fs.existsSync(stored) && fs.lstatSync(path.join(A, '.env')).isSymbolicLink());
  t('secrets: the link is ignored by git', !git(A, 'status', '--porcelain').out.includes('.env'));
  const lk = link(M, mini, shared);
  t('secrets: link creates the link on the other Mac', lk.linked.join() === '.env' && fs.readFileSync(path.join(M, '.env'), 'utf8') === 'SECRET=1\n');

  // ship: gate lookup, PR body, dry run
  const gr = path.join(T, 'gaterepo'); fs.mkdirSync(path.join(gr, '.claude'), { recursive: true });
  t('ship gate: none defined', findGate(gr, null) === null);
  fs.writeFileSync(path.join(gr, 'package.json'), JSON.stringify({ scripts: { gate: 'node t.js' } }));
  t('ship gate: npm gate script', findGate(gr, null)?.cmd === 'npm run -s gate');
  fs.writeFileSync(path.join(gr, 'pnpm-lock.yaml'), '');
  t('ship gate: pnpm when the repo uses it', findGate(gr, null)?.cmd === 'pnpm run -s gate');
  fs.writeFileSync(path.join(gr, '.claude', 'gate'), '# gate\nmake check\n');
  t('ship gate: .claude/gate wins, then --gate', findGate(gr, null)?.cmd === 'make check' && findGate(gr, 'x')?.from === '--gate');
  {
    const gh = { accounts: ['mithtech-is', 'suparikoli'], active: 'mithtech-is', mapped: (o) => (o === 'Mithtech-Bengaluru' ? 'suparikoli' : '') };
    const req = (p, u) => ({ protocol: 'https', host: 'github.com', path: p, ...(u ? { username: u } : {}) });
    t('gh-credential: owner login, org map, active fallback, URL user, other hosts skipped',
      pickAccount(req('suparikoli/000-docker.git'), gh) === 'suparikoli' && pickAccount(req('Mithtech-Bengaluru/kit.git'), gh) === 'suparikoli'
      && pickAccount(req('frappe/erpnext.git'), gh) === 'mithtech-is' && pickAccount(req('suparikoli/x.git', 'mithtech-is'), gh) === 'mithtech-is'
      && pickAccount(req('a/b', 'stranger'), gh) === null && pickAccount({ protocol: 'https', host: 'git.po5.in', path: 'a/b' }, gh) === null
      && parseCred('protocol=https\nhost=github.com\npath=a/b=c\n\n').path === 'a/b=c');
    t('gh-credential: GH_TOKEN, then GITHUB_TOKEN, win over the per-owner choice', envToken({ GH_TOKEN: 'a', GITHUB_TOKEN: 'b' }) === 'a' && envToken({ GITHUB_TOKEN: 'b' }) === 'b' && envToken({}) === '');
    {
      const w = '!node "/k/scripts/gh-credential.mjs"';
      t('gh-credential: install keeps other github.com helpers and replaces gh and older copies',
        JSON.stringify(helperList(['', '!/opt/homebrew/bin/gh auth git-credential', 'store'], w)) === JSON.stringify(['', w, 'store'])
        && JSON.stringify(helperList(['', '!node "/old/kit/scripts/gh-credential.mjs"'], w)) === JSON.stringify(['', w])
        && JSON.stringify(helperList([''], w)) === JSON.stringify(['', w]));
    }
  }
  t('ship: Forgejo repo from https, ssh and scp URLs; GitHub is not Forgejo', forgejoRepo('https://git.po5.in/mithtech/API_endpoint_finder.git')?.repo === 'mithtech/API_endpoint_finder' && forgejoRepo('ssh://git@git.po5.in:2222/mithtech/x.git')?.host === 'git.po5.in' && forgejoRepo('git@git.po5.in:mithtech/x')?.repo === 'mithtech/x' && forgejoRepo('https://github.com/a/b.git') === null);
  {
    const realFetch = globalThis.fetch, calls = [];
    let merges = 0;
    globalThis.fetch = async (url, o) => {
      calls.push(`${o.method} ${url.replace(/^https:\/\/[^/]+\/api\/v1\/repos\/m\/x/, '')}`);
      const body = (j, status = 200) => ({ ok: status < 300, status, text: async () => JSON.stringify(j) });
      if (o.method === 'GET') return body([{ number: 7, head: { ref: 'other' }, base: { ref: 'main' } }]);
      if (o.method === 'POST' && url.endsWith('/pulls')) return body({ number: 8 }, 201);
      if (url.endsWith('/merge')) { merges++; const d = JSON.parse(o.body); return merges === 1 ? body({ message: 'Please try again later' }, 405) : d.Do === 'squash' && d.delete_branch_after_merge === false && d.MergeTitleField === 'T (#8)' ? body({}) : body({ message: 'bad' }, 422); }
      return body({ message: 'unexpected' }, 500);
    };
    const err = await forgejoShip({ host: 'h', repo: 'm/x' }, 'tok', { main: 'main', branch: 'wip', title: 'T', body: 'B', deleteBranch: false, sleepMs: 1 });
    globalThis.fetch = realFetch;
    t('ship Forgejo: opens a PR, retries while mergeability is pending, squash-merges', err === null && calls.join('|') === 'GET /pulls?state=open&limit=50|POST /pulls|POST /pulls/8/merge|POST /pulls/8/merge', `${err} ${calls.join('|')}`);
  }
  t('ship PR body: gate result and change list', /PASS/.test(prBody({ cmd: 'c', from: 'f' }, { code: 0, out: '' }, ['add x'])) && /- add x/.test(prBody(null, null, ['add x'])) && /not run/.test(prBody({ cmd: 'c', from: 'f' }, null)));
  git(A, 'switch', '-q', '-c', 'feat/x'); write(path.join(A, 'f.txt'), 'x\n'); git(A, 'add', '-A'); git(A, 'commit', '-q', '-m', 'add f');
  const sd = spawnSync(process.execPath, [path.join(KIT, 'scripts', 'ship.mjs'), '--dry-run', '--no-gate'], { cwd: A, env, encoding: 'utf8' });
  t('ship: dry run on a feature branch shows the PR into main', sd.status === 0 && /would push feat\/x, open PR/.test(sd.stdout), sd.stdout + sd.stderr);
  const sm = spawnSync(process.execPath, [path.join(KIT, 'scripts', 'ship.mjs'), '--dry-run'], { cwd: src, env, encoding: 'utf8' });
  t('ship: refuses to run on main', sm.status === 1 && /not main/.test(sm.stderr));

  // misc
  const fh = path.join(T, 'home'); write(path.join(fh, 'Library', 'Application Support', 'Syncthing', 'config.xml'), '<configuration><folder id="default" label="Default" path="/Volumes/X/Sync" type="sendreceive"></folder><folder id="c" path="~/Coding"></folder></configuration>');
  t('syncthing: folder path by id', L.syncthingFolder(fh, 'default') === '/Volumes/X/Sync' && L.syncthingFolder(fh, 'nope') === null);
  t('shared root: <default folder>/0000.codesync unless set', L.defaultSharedRoot(fh) === '/Volumes/X/Sync/0000.codesync'
    && L.sharedRoot({}, fh) === '/Volumes/X/Sync/0000.codesync' && L.sharedRoot({ sharedRoot: '/x' }, fh) === '/x');
}
