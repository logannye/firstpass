// tools/config-push.py types the answers when `supabase config push` asks
// before each write, because the CLI answers YES for itself when nobody is at
// a terminal (see the top of supabase/config.toml). What it decides to type is
// checked here by the tool's own self-test: yes to the sign-in question alone
// and only for differences somebody read, no to everything else. Nothing is
// run against a project.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const python = spawnSync('python3', ['--version']);
const skip = python.status !== 0 && 'python3 is not installed';

test('the settings push answers yes only to the sign-in question, and only for differences that were read', { skip }, () => {
  const run = spawnSync('python3', ['-I', join(root, 'tools/config-push.py'), '--self-test'], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr.slice(-600));
  assert.equal(run.stdout.trim(), 'ok');
});

// Each of these would make the CLI answer yes to everything.
test('the settings push refuses to run with a switch that answers yes to everything', { skip }, () => {
  const tool = join(root, 'tools/config-push.py');
  const forced = spawnSync('python3', ['-I', tool, 'preview', '--no-rehearsal', '--cli', '/usr/bin/true'],
    { encoding: 'utf8', env: { ...process.env, SUPABASE_YES: '1' } });
  assert.notEqual(forced.status, 0);
  assert.match(forced.stderr, /SUPABASE_YES is set/);
  // And apply will not start without the fingerprint of differences that were read.
  const blind = spawnSync('python3', ['-I', tool, 'apply', '--no-rehearsal', '--cli', '/usr/bin/true'], { encoding: 'utf8' });
  assert.notEqual(blind.status, 0);
  assert.match(blind.stderr, /apply needs --differences/);
});

// At a question nobody answers, the CLI answers yes by itself after ten
// minutes. The tool's own timer has to end a stalled run before that, however
// the tool is started. /usr/bin/false stands in for the CLI here, so nothing
// can be pushed whatever this does.
test('the settings push will not be told to wait as long as the CLI takes to answer yes by itself', { skip }, () => {
  const tool = join(root, 'tools/config-push.py');
  for (const seconds of ['900', '600', '301', '0', '-5']) {
    const run = spawnSync('python3', ['-I', tool, 'rehearse', `--deadline=${seconds}`, '--cli', '/usr/bin/false'], { encoding: 'utf8' });
    assert.notEqual(run.status, 0, `--deadline ${seconds} was accepted`);
    assert.match(run.stderr, /--deadline/, `--deadline ${seconds}: ${run.stderr.slice(-200)}`);
  }
});
