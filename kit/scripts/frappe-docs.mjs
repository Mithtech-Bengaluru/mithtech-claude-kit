#!/usr/bin/env node
// Current Frappe docs for sessions (rule F27). Reads no whole doc set: it greps the page indexes and prints only matches.
//   node kit/scripts/frappe-docs.mjs search <term> [--space framework,hr] [--bench <dir>]
//   node kit/scripts/frappe-docs.mjs get <docs url or path> [--again]
// search: lists same-name folders and apps on the bench, then matching docs pages (indexes cached 1 hour).
// get: prints one page as markdown with its `updated` date. A page already printed in the last 2 hours is not printed again.
// Exit 0 ok, 2 bad use, 3 docs not reachable (use the bench source). Sends no project or user data.
import fs from 'node:fs';
import path from 'node:path';
import { CLAUDE_DIR, exists, findUp, readText } from '../lib/common.mjs';

const BASE = process.env.MITHTECH_FRAPPE_DOCS_BASE || 'https://docs.frappe.io';
const FIXTURES = process.env.MITHTECH_FRAPPE_DOCS_DIR; // tests: read files from this folder instead of the network
const CACHE = path.join(CLAUDE_DIR, 'cache', 'frappe-docs');
const INDEX_TTL_MS = 60 * 60 * 1000, SEEN_TTL_MS = 2 * 60 * 60 * 1000, MAX_HITS = 12;
// installed app -> docs space; the framework space is always searched
const SPACE_OF = { erpnext: 'erpnext', hrms: 'hr', crm: 'crm', helpdesk: 'helpdesk', lending: 'lending', education: 'education', raven: 'raven', insights: 'insights', builder: 'builder', drive: 'drive', wiki: 'wiki', books: 'books', gantt: 'gantt', lms: 'learning' };

const key = (s) => s.replace(/[^a-z0-9]+/gi, '_').slice(0, 120);
const fresh = (f, ttl) => { try { return Date.now() - fs.statSync(f).mtimeMs < ttl; } catch { return false; } };

export class Unreachable extends Error {}

async function fetchText(url) {
  if (FIXTURES) {
    const f = path.join(FIXTURES, new URL(url).pathname.replace(/^\//, ''));
    if (!exists(f)) throw new Unreachable(`not found: ${url}`);
    return readText(f);
  }
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'kit-docs-reader/1.0' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Unreachable(`${r.status} for ${url}`);
    return await r.text();
  } catch (e) {
    throw e instanceof Unreachable ? e : new Unreachable(`${url}: ${e.message}`);
  }
}

// text of a page or index, cached on disk for ttl
async function cached(url, ttl) {
  if (FIXTURES) return fetchText(url);
  const f = path.join(CACHE, key(url));
  if (fresh(f, ttl)) return readText(f);
  const text = await fetchText(url);
  try { fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(f, text); } catch { /* read-only home: still answer */ }
  return text;
}

// the bench root above a folder, or null
export function benchRoot(from) {
  const apps = findUp(from, path.join('sites', 'apps.txt'));
  return apps ? path.dirname(path.dirname(apps)) : null;
}

// what the bench already has under this name: version, installed apps and frappe core folders
export function benchHits(root, term) {
  const flat = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const t = flat(term);
  const out = { version: null, apps: [], core: [] };
  const init = readText(path.join(root, 'apps', 'frappe', 'frappe', '__init__.py'));
  out.version = init.match(/__version__\s*=\s*["']([^"']+)/)?.[1] || null;
  out.apps = readText(path.join(root, 'sites', 'apps.txt')).split('\n').map((a) => a.trim()).filter((a) => a && flat(a).includes(t));
  try { out.core = fs.readdirSync(path.join(root, 'apps', 'frappe', 'frappe'), { withFileTypes: true }).filter((d) => d.isDirectory() && flat(d.name).includes(t)).map((d) => d.name); } catch { /* no frappe app */ }
  return out;
}

// index lines that mention every word of the term, as "title | url | description"
export function indexHits(index, term) {
  const words = term.toLowerCase().split(/\s+/).filter(Boolean);
  const out = [];
  for (const line of index.split('\n')) {
    const m = line.match(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)(?::\s*(.*))?/);
    if (!m) continue;
    const low = line.toLowerCase();
    if (words.every((w) => low.includes(w))) out.push(`${m[1]} | ${m[2]}${m[3] ? ` | ${m[3].slice(0, 110)}` : ''}`);
  }
  return out;
}

function normalizeUrl(arg) {
  const u = new URL(/^https?:/.test(arg) ? arg : `${BASE}/${arg.replace(/^\//, '')}`);
  if (!FIXTURES && u.origin !== new URL(BASE).origin) throw new Error(`only ${BASE} pages: ${arg}`);
  if (!u.pathname.endsWith('.md')) u.pathname += '.md';
  return u.toString();
}

async function search(term, flags) {
  const root = flags.bench || benchRoot(process.cwd());
  let spaces = ['framework'];
  if (root) {
    const h = benchHits(root, term);
    console.log(`bench: ${root} | Frappe ${h.version || 'unknown'}`);
    console.log(`  same-name apps: ${h.apps.join(', ') || 'none'}`);
    console.log(`  same-name folders in frappe core: ${h.core.join(', ') || 'none'}`);
    const installed = readText(path.join(root, 'sites', 'apps.txt')).split('\n').map((a) => a.trim());
    spaces.push(...installed.map((a) => SPACE_OF[a]).filter(Boolean));
  } else console.log('bench: none found from here (pass --bench <dir> to check the source)');
  if (flags.space) spaces = flags.space.split(',');
  spaces = [...new Set(spaces)];
  let failed = 0;
  for (const s of spaces) {
    try {
      const hits = indexHits(await cached(`${BASE}/${s}/llms.txt`, INDEX_TTL_MS), term);
      console.log(`docs ${s}: ${hits.length} page(s)`);
      for (const x of hits.slice(0, MAX_HITS)) console.log(`  ${x}`);
      if (hits.length > MAX_HITS) console.log(`  ... ${hits.length - MAX_HITS} more; narrow the term`);
    } catch (e) {
      failed++;
      console.log(`docs ${s}: not reachable (${e.message})`);
    }
  }
  if (failed === spaces.length) { console.log('docs not reachable: use the bench source and say so (rule F27).'); return 3; }
  return 0;
}

async function get(arg, flags) {
  const url = normalizeUrl(arg);
  const seen = path.join(CACHE, `seen-${key(url)}`);
  if (!flags.again && !FIXTURES && fresh(seen, SEEN_TTL_MS)) { console.log(`already read in the last 2 hours: ${url} (use --again to print it)`); return 0; }
  const text = await cached(url, INDEX_TTL_MS);
  const updated = text.match(/^updated:\s*"?([^"\n]+)/m)?.[1];
  console.log(`# ${url}${updated ? ` | updated ${updated}` : ''}`);
  console.log(text.replace(/^---\n[\s\S]*?\n---\n/, '').trim());
  if (!FIXTURES) { try { fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(seen, ''); } catch { /* ignore */ } }
  return 0;
}

if (process.argv[1]?.endsWith('frappe-docs.mjs')) {
  const args = process.argv.slice(2);
  const flags = {};
  const rest = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--again') flags.again = true;
    else if (args[i] === '--space' || args[i] === '--bench') flags[args[i].slice(2)] = args[++i];
    else rest.push(args[i]);
  }
  const [cmd, ...more] = rest;
  const term = more.join(' ').trim();
  if (!['search', 'get'].includes(cmd) || !term) {
    console.error('usage: frappe-docs.mjs search <term> [--space a,b] [--bench dir] | get <url> [--again]');
    process.exit(2);
  }
  try {
    process.exit(await (cmd === 'search' ? search(term, flags) : get(term, flags)));
  } catch (e) {
    console.error(e instanceof Unreachable ? `docs not reachable: ${e.message}. Use the bench source and say so (rule F27).` : e.message);
    process.exit(e instanceof Unreachable ? 3 : 2);
  }
}
