import assert from 'node:assert/strict';
import test from 'node:test';
import { createShellDispatcher } from '../src/ui/server.ts';

test('shell web playground executes commands and exposes history and env', async () => {
  const dispatch = createShellDispatcher();
  const home = await dispatch('GET', '/');
  assert.equal(home.status, 200);
  assert.ok(home.body.includes('id="shell-output"'));

  const execRes = await dispatch('POST', '/api/exec', JSON.stringify({ command: 'echo "hello ui"' }));
  assert.equal(execRes.status, 200);
  const parsed = JSON.parse(execRes.body) as { stdout: string; exitCode: number };
  assert.equal(parsed.exitCode, 0);
  assert.equal(parsed.stdout.trim(), 'hello ui');

  const histRes = await dispatch('GET', '/api/history');
  const hist = JSON.parse(histRes.body) as string[];
  assert.equal(hist.length, 1);
});
