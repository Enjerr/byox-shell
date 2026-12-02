import assert from 'node:assert/strict';
import test from 'node:test';
import { VirtualShellEnvironment } from '../src/adapters/virtual-env.ts';
import { executeShellLine } from '../src/core/evaluator.ts';
import { tokenizeShell } from '../src/core/lexer.ts';

test('lexer handles single quotes, double quotes, and env expansion', () => {
  const tokens = tokenizeShell('echo "hi $USER" \'literal $USER\'', { USER: 'ada' });
  assert.deepEqual(
    tokens.map((t) => t.value),
    ['echo', 'hi ada', 'literal $USER']
  );
});

test('evaluator runs pipelines, file redirection, and logical operators', () => {
  const env = new VirtualShellEnvironment();
  executeShellLine('echo "zeta" > items.txt && echo "alpha" >> items.txt && echo "beta" >> items.txt', env);

  const piped = executeShellLine('cat items.txt | sort | grep a | wc -l', env);
  assert.equal(piped.exitCode, 0);
  assert.equal(piped.stdout.trim(), '3');

  const fallback = executeShellLine('false || echo "recovered"', env);
  assert.equal(fallback.stdout.trim(), 'recovered');
});

test('export, alias, and cd update virtual environment state', () => {
  const env = new VirtualShellEnvironment();
  executeShellLine('mkdir src && cd src && export MODE=strict && alias hi="echo hello"', env);
  assert.equal(executeShellLine('pwd', env).stdout.trim(), '/workspace/src');
  assert.equal(executeShellLine('hi $MODE', env).stdout.trim(), 'hello strict');
});
