// ONE Next server for the entire web tier.
//
// Each test file used to start its own on port 3100, which raced and produced
// EADDRINUSE the moment a second file existed. Node's --test-global-setup runs
// this once for the whole run instead.
import { startServer, stopServer } from './server.mjs';

export async function globalSetup() {
  await startServer();
}

export async function globalTeardown() {
  await stopServer();
}
