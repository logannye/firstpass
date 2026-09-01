// Boots `next start` for the web test tier. The exam app's own tests run at
// file:// and must never depend on this — see the plan's Global Constraints.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 3100;
export const BASE = `http://127.0.0.1:${PORT}`;

let proc = null;

async function waitForReady(timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(BASE, { redirect: 'manual' });
      if (r.status > 0) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`next start did not answer on ${BASE} within ${timeoutMs}ms`);
}

export async function startServer() {
  proc = spawn('npx', ['next', 'start', '-p', String(PORT)], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env },
  });
  proc.stderr.on('data', (b) => process.stderr.write(`[next] ${b}`));
  await waitForReady();
}

export async function stopServer() {
  if (!proc) return;
  proc.kill('SIGTERM');
  proc = null;
}
