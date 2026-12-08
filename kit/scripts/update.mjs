#!/usr/bin/env node
// Update check (zero tokens). Session start runs it with --background: it only LOOKS for a newer release tag
// and leaves a one-line notice. Nothing is installed until the user runs:  node kit/scripts/update.mjs --apply
// --apply first prints what will change (permission rules, global CLAUDE.md, hooks), then moves the clone to
// the tag and re-runs the installer. A tag is accepted only when:
//  - it is vX.Y.Z and its commit is on origin/main, and
//  - its signature verifies against kit/allowed_signers in the CURRENT trusted copy. An unsigned tag, or a
//    kit without allowed_signers, is refused unless the local config sets allowUnsignedUpdates.
// Never updates over local uncommitted kit edits.
import path from 'node:path';
import { STATE, localConfig, readJSON, writeJSON, git, run, semverCmp, exists, readText } from '../lib/common.mjs';

const quiet = process.argv.includes('--background');
const apply = process.argv.includes('--apply');
const cfg = localConfig();
const repo = cfg.kitPath;
const done = (message, extra = {}) => {
  const st = readJSON(STATE, {});
  writeJSON(STATE, { ...st, lastCheck: new Date().toISOString(), message, shown: !message, ...extra });
  if (!quiet && message) console.log(message);
  process.exit(0);
};
if (!repo || !exists(path.join(repo, 'kit', 'install.mjs'))) done('');

const dirty = git(repo, 'status', '--porcelain', '--', 'kit', '.claude-plugin', 'RULES.md', 'catalog').out;
const f = git(repo, 'fetch', '--quiet', '--tags', '--prune', 'origin', '+refs/heads/main:refs/remotes/origin/main');
if (f.code !== 0) done(''); // offline: stay quiet

const tags = git(repo, 'tag', '--list', 'v*').out.split('\n').filter((t) => /^v\d+\.\d+\.\d+$/.test(t)).sort(semverCmp);
const newest = tags.at(-1);
const current = 'v' + readText(path.join(repo, 'kit', 'VERSION')).trim();
if (!newest || semverCmp(newest, current) <= 0) done('');
if (dirty) done(`kit ${newest} is available, but local kit edits exist in ${repo}; not updated. Commit or stash them first.`);

const commit = git(repo, 'rev-list', '-n', '1', newest).out;
if (git(repo, 'merge-base', '--is-ancestor', commit, 'origin/main').code !== 0) done(`refused ${newest}: its commit is not on protected main.`);
const signers = path.join(repo, 'kit', 'allowed_signers');
if (exists(signers)) {
  const v = git(repo, '-c', `gpg.ssh.allowedSignersFile=${signers}`, 'verify-tag', newest);
  if (v.code !== 0) done(`refused ${newest}: tag signature does not verify.`);
} else if (!cfg.allowUnsignedUpdates) {
  done(`kit ${newest} is available but cannot be verified: this kit has no kit/allowed_signers. Add the maintainer's signing key there, or set allowUnsignedUpdates in the local config.`);
}

// what the update changes, for the user to read before it lands
const changed = git(repo, 'diff', '--stat', `${current}..${newest}`, '--', 'kit/settings.kit.json', 'kit/templates/global-CLAUDE.md', 'kit/hooks', 'kit/lib/guard.mjs', 'kit/rules.json', 'kit/conflicts.json', 'kit/registry').out;
const summary = changed ? changed.split('\n').slice(0, -1).map((l) => l.trim().split('|')[0].trim()).join(', ') : 'no rule, hook or permission file';
if (!apply) done(`kit ${newest} is available (you run ${current}). It changes: ${summary}. Review: git -C ${repo} diff ${current}..${newest} -- kit. Install: node ${path.join(repo, 'kit', 'scripts', 'update.mjs')} --apply`);
console.log(`Updating ${current} -> ${newest}. Changes:\n${changed || '(none in rule, hook or permission files)'}`);

const branch = git(repo, 'rev-parse', '--abbrev-ref', 'HEAD').out;
let r;
if (branch === 'HEAD') r = git(repo, 'checkout', '--quiet', '--detach', newest);
else if (branch === 'main') r = git(repo, 'merge', '--ff-only', '--quiet', newest);
else done(`kit ${newest} is available; the clone is on branch ${branch}, so it was not updated.`);
if (r.code !== 0) done(`kit ${newest}: fast-forward failed (${r.err.split('\n')[0]}).`);

const inst = run(process.execPath, [path.join(repo, 'kit', 'install.mjs'), '--update', '--quiet'], { timeout: 120000 });
done(inst.code === 0 ? `updated to ${newest} (was ${current}). Restart Claude Code to load it. Go back with: node ${path.join(repo, 'kit', 'install.mjs')} --rollback` : `updated files to ${newest}, but the installer failed: run node kit/install.mjs --update`);
