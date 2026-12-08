// Machine-wide slots for heavy jobs (full gates, Rust builds, full test suites) so many parallel sessions
// cannot overload the machine. A slot is a lock file holding the owner's process id; a slot whose process
// is gone is freed. Waiting reads lock files only, never process names.
// Also the disk-space floor that refuses new units when the drive is nearly full.
import fs from 'node:fs';
import path from 'node:path';
import { CLAUDE_DIR, localConfig, readText } from './common.mjs';

export const SLOT_DIR = () => process.env.MITHTECH_SLOT_DIR || path.join(CLAUDE_DIR, 'mithtech-kit', 'slots');
export const DEFAULTS = { heavySlots: 2, minFreeGB: 60 };
export const slotCount = (cfg = localConfig()) => Math.max(1, Number(cfg.heavySlots ?? DEFAULTS.heavySlots));

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

// live holders of a pool: [{ file, pid, label, since }]; stale lock files are removed
export function holders(pool = 'heavy') {
  const dir = path.join(SLOT_DIR(), pool);
  fs.mkdirSync(dir, { recursive: true });
  const out = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.lock'))) {
    const p = path.join(dir, f);
    const [pid, label = '', since = ''] = readText(p).trim().split('\t');
    if (pid && alive(Number(pid))) out.push({ file: p, pid: Number(pid), label, since });
    else fs.rmSync(p, { force: true });
  }
  return out;
}

// try once: returns the lock path or null. `pid` is the process that holds the slot (default: this one).
export function tryAcquire(pool = 'heavy', { label = '', pid = process.pid, n = slotCount() } = {}) {
  const dir = path.join(SLOT_DIR(), pool);
  for (let i = 0; i < n; i++) {
    holders(pool);
    const p = path.join(dir, `slot-${i}.lock`);
    try {
      fs.writeFileSync(p, `${pid}\t${label}\t${new Date().toISOString()}\n`, { flag: 'wx' }); // atomic create
      return p;
    } catch { /* taken */ }
  }
  return null;
}

// wait until a slot is free (polls lock files). onWait is called once with the current holders.
export async function acquire(pool = 'heavy', { label = '', pid = process.pid, n = slotCount(), pollMs = 5000, timeoutMs = 0, onWait } = {}) {
  const start = Date.now();
  let told = false;
  for (;;) {
    const p = tryAcquire(pool, { label, pid, n });
    if (p) return p;
    if (!told && onWait) { onWait(holders(pool)); told = true; }
    if (timeoutMs && Date.now() - start > timeoutMs) return null;
    await new Promise((r) => setTimeout(r, pollMs));
  }
}

export function release(lock) { if (lock) fs.rmSync(lock, { force: true }); }

// free space in GB on the drive that holds `dir`
export function freeGB(dir) {
  try { const s = fs.statfsSync(dir); return (s.bavail * s.bsize) / 1024 ** 3; } catch { return Infinity; }
}
export function diskCheck(dir, cfg = localConfig()) {
  const floor = Number(cfg.minFreeGB ?? DEFAULTS.minFreeGB);
  const free = freeGB(dir);
  return { ok: !(floor > 0) || free >= floor, free: Math.floor(free), floor };
}
