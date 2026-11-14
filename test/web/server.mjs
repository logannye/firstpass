// Boots `next start` for the web test tier. The exam app's own tests run at
// file:// and must never depend on this — see the plan's Global Constraints.
import { spawn } from 'node:child_process';
import { createConnection } from 'node:net';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
// 3100 unless WEB_TEST_PORT says otherwise. Two checkouts of the repository
// on one machine each need a port of their own to run this tier at once.
const PORT = Number(process.env.WEB_TEST_PORT) || 3100;
export const BASE = `http://127.0.0.1:${PORT}`;

let proc = null;

function portInUse() {
  return new Promise((resolve) => {
    const sock = createConnection({ port: PORT, host: '127.0.0.1' });
    sock.once('connect', () => { sock.destroy(); resolve(true); });
    sock.once('error', () => resolve(false));
  });
}

async function waitFor(predicate, what, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`timed out after ${timeoutMs}ms waiting for ${what}`);
}

export async function startServer() {
  // A previous run's server may still be shutting down. Binding against a
  // dying server produced intermittent 307s and "no session cookie issued"
  // failures that looked like auth bugs — measured 2026-08-25.
  if (await portInUse()) {
    await waitFor(async () => !(await portInUse()), `port ${PORT} to be released`, 15000);
  }

  proc = spawn('npx', ['next', 'start', '-p', String(PORT)], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, BILLING_LIVE: '0' },
  });
  proc.stderr.on('data', (b) => process.stderr.write(`[next] ${b}`));

  await waitFor(async () => {
    try { return (await fetch(BASE, { redirect: 'manual' })).status > 0; }
    catch { return false; }
  }, `next start to answer on ${BASE}`, 60000);
}

export async function stopServer() {
  if (!proc) return;
  const child = proc;
  proc = null;
  child.kill('SIGTERM');
  // Wait for the port to actually free. SIGTERM returning is not the same as
  // the listener being gone, and the next run binds immediately.
  try {
    await waitFor(async () => !(await portInUse()), `port ${PORT} to close`, 8000);
  } catch {
    child.kill('SIGKILL');
    await waitFor(async () => !(await portInUse()), `port ${PORT} after SIGKILL`, 5000);
  }
}
