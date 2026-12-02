import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VirtualShellEnvironment } from '../adapters/virtual-env.ts';
import { executeShellLine } from '../core/evaluator.ts';

export function runShellCli(args: string[]): number {
  const env = new VirtualShellEnvironment();
  if (args[0] === '-c' && args[1]) {
    const res = executeShellLine(args[1], env);
    if (res.stdout) {
      process.stdout.write(res.stdout);
    }
    if (res.stderr) {
      process.stderr.write(res.stderr);
    }
    return res.exitCode;
  }

  const rl = createInterface({ input: process.stdin, output: process.stdout, prompt: 'byox-sh> ' });
  rl.prompt();
  rl.on('line', (line: string) => {
    if (line.trim() === 'exit') {
      rl.close();
      return;
    }
    const res = executeShellLine(line, env);
    if (res.stdout) {
      process.stdout.write(res.stdout);
    }
    if (res.stderr) {
      process.stderr.write(res.stderr);
    }
    rl.prompt();
  });
  return 0;
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === resolve(currentFile)) {
  process.exitCode = runShellCli(process.argv.slice(2));
}
