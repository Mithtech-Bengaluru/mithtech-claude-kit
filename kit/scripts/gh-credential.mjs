#!/usr/bin/env node
// Git credential helper for github.com that picks the gh login by repository owner, so one Mac can
// work with private repos of several GitHub accounts without `gh auth switch`.
//   git config --global credential.https://github.com.useHttpPath true
//   git config --global credential.https://github.com.helper '!node "<kit>/scripts/gh-credential.mjs"'
// (install.mjs --live-sync sets both.) Account for a repo, first match wins:
//   0. GH_TOKEN or GITHUB_TOKEN in the environment (as gh does): a job or script that sets one uses only it
//   1. the user name in the URL (https://<user>@github.com/...)
//   2. git config kit.<owner in lower case>.githubAccount   (an organisation: kit.mithtech-bengaluru.githubAccount suparikoli)
//   3. the owner itself, when gh is logged in to that account
//   4. the active gh account
// Prints nothing for other hosts, so the next helper answers. store/erase do nothing: gh owns the tokens.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

export const envToken = (env = process.env) => env.GH_TOKEN || env.GITHUB_TOKEN || '';
// The github.com helper list install.mjs writes: '' (drops inherited helpers such as osxkeychain), this helper,
// then any other helper the person set; gh's own helper and older copies of this one are replaced.
export const helperList = (have, want) => ['', want, ...have.filter((h) => h && h !== want && !/(^|[\\/ ])gh(\.exe)?"? auth git-credential|gh-credential\.mjs/.test(h))];
export const parseCred = (text) => Object.fromEntries(String(text).split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));

// accounts: gh logins on this Mac; mapped(owner): configured account or ''
export function pickAccount(req, { accounts = [], active = '', mapped = () => '' } = {}) {
  if (req.protocol !== 'https' || (req.host || '').toLowerCase() !== 'github.com') return null;
  const has = (a) => accounts.find((x) => x.toLowerCase() === String(a || '').toLowerCase());
  if (req.username) return has(req.username) || null;
  const owner = (req.path || '').split('/')[0];
  return (owner && has(mapped(owner))) || (owner && has(owner)) || active || null;
}

const run = (cmd, args) => { const r = spawnSync(cmd, args, { encoding: 'utf8' }); return r.status === 0 ? r.stdout.trim() : ''; };
function ghAccounts() {
  const out = spawnSync('gh', ['auth', 'status', '--hostname', 'github.com'], { encoding: 'utf8' });
  const text = `${out.stdout}\n${out.stderr}`;
  const accounts = [...text.matchAll(/account (\S+)/g)].map((m) => m[1]);
  const active = (text.match(/account (\S+)[^\n]*\n\s*- Active account: true/) || [])[1] || '';
  return { accounts, active };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] !== 'get') process.exit(0);
  const req = parseCred(fs.readFileSync(0, 'utf8'));
  if (req.protocol !== 'https' || (req.host || '').toLowerCase() !== 'github.com') process.exit(0);
  const env = envToken();
  if (env) { process.stdout.write(`username=${req.username || 'x-access-token'}\npassword=${env}\n`); process.exit(0); }
  const acct = pickAccount(req, { ...ghAccounts(), mapped: (o) => run('git', ['config', '--get', `kit.${o.toLowerCase()}.githubAccount`]) });
  const token = acct && run('gh', ['auth', 'token', '--hostname', 'github.com', '--user', acct]);
  if (token) process.stdout.write(`username=${acct}\npassword=${token}\n`);
}
