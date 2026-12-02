import { tokenizeShell } from './lexer.ts';
import { parseShellCommand, type SimpleCommandNode } from './parser.ts';

export interface ShellExecutionResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export interface ShellEnvironment {
  getCwd(): string;
  setCwd(dir: string): void;
  getEnv(): Record<string, string>;
  setEnvVar(key: string, value: string): void;
  unsetEnvVar(key: string): void;
  getAliases(): Record<string, string>;
  setAlias(name: string, expansion: string): void;
  getHistory(): string[];
  pushHistory(line: string): void;
  readFile(path: string): string | null;
  writeFile(path: string, content: string, append: boolean): void;
  listDir(path?: string): string[];
  makeDir(path: string): void;
}

function runBuiltin(cmd: SimpleCommandNode, stdinText: string, env: ShellEnvironment): ShellExecutionResult {
  const name = cmd.argv[0];
  const args = cmd.argv.slice(1);

  if (name === 'echo') {
    return { exitCode: 0, stdout: args.join(' ') + '\n', stderr: '' };
  }
  if (name === 'pwd') {
    return { exitCode: 0, stdout: env.getCwd() + '\n', stderr: '' };
  }
  if (name === 'cd') {
    const target = args[0] ?? '/';
    env.setCwd(target);
    return { exitCode: 0, stdout: '', stderr: '' };
  }
  if (name === 'env') {
    const lines = Object.entries(env.getEnv()).map(([k, v]) => `${k}=${v}`);
    return { exitCode: 0, stdout: lines.join('\n') + (lines.length ? '\n' : ''), stderr: '' };
  }
  if (name === 'export') {
    for (const pair of args) {
      const eq = pair.indexOf('=');
      if (eq > 0) {
        env.setEnvVar(pair.slice(0, eq), pair.slice(eq + 1));
      }
    }
    return { exitCode: 0, stdout: '', stderr: '' };
  }
  if (name === 'unset') {
    for (const key of args) {
      env.unsetEnvVar(key);
    }
    return { exitCode: 0, stdout: '', stderr: '' };
  }
  if (name === 'alias') {
    if (args.length === 0) {
      const out = Object.entries(env.getAliases()).map(([k, v]) => `${k}='${v}'`).join('\n');
      return { exitCode: 0, stdout: out ? out + '\n' : '', stderr: '' };
    }
    for (const pair of args) {
      const eq = pair.indexOf('=');
      if (eq > 0) {
        env.setAlias(pair.slice(0, eq), pair.slice(eq + 1));
      }
    }
    return { exitCode: 0, stdout: '', stderr: '' };
  }
  if (name === 'history') {
    const out = env.getHistory().map((h, i) => `${i + 1}  ${h}`).join('\n');
    return { exitCode: 0, stdout: out ? out + '\n' : '', stderr: '' };
  }
  if (name === 'touch') {
    for (const file of args) {
      if (env.readFile(file) === null) {
        env.writeFile(file, '', false);
      }
    }
    return { exitCode: 0, stdout: '', stderr: '' };
  }
  if (name === 'mkdir') {
    for (const dir of args) {
      env.makeDir(dir);
    }
    return { exitCode: 0, stdout: '', stderr: '' };
  }
  if (name === 'ls') {
    const entries = env.listDir(args[0]);
    return { exitCode: 0, stdout: entries.join('\n') + (entries.length ? '\n' : ''), stderr: '' };
  }
  if (name === 'cat') {
    if (args.length === 0) {
      return { exitCode: 0, stdout: stdinText, stderr: '' };
    }
    const chunks: string[] = [];
    for (const file of args) {
      const text = env.readFile(file);
      if (text === null) {
        return { exitCode: 1, stdout: '', stderr: `cat: ${file}: No such file\n` };
      }
      chunks.push(text);
    }
    return { exitCode: 0, stdout: chunks.join(''), stderr: '' };
  }
  if (name === 'grep') {
    const pattern = args[0] ?? '';
    const source = args[1] ? env.readFile(args[1]) : stdinText;
    if (source === null) {
      return { exitCode: 1, stdout: '', stderr: `grep: ${args[1]}: No such file\n` };
    }
    const lines = source.split(/\r?\n/).filter((l) => l.length > 0 && l.includes(pattern));
    return { exitCode: lines.length > 0 ? 0 : 1, stdout: lines.length ? lines.join('\n') + '\n' : '', stderr: '' };
  }
  if (name === 'wc') {
    const source = args[0] && args[0] !== '-l' ? env.readFile(args[0]) ?? '' : stdinText;
    const lines = source === '' ? 0 : source.replace(/\n$/, '').split(/\r?\n/).length;
    const words = source.trim() === '' ? 0 : source.trim().split(/\s+/).length;
    const bytes = Buffer.byteLength(source, 'utf8');
    if (args.includes('-l')) {
      return { exitCode: 0, stdout: `${lines}\n`, stderr: '' };
    }
    return { exitCode: 0, stdout: `${lines} ${words} ${bytes}\n`, stderr: '' };
  }
  if (name === 'sort') {
    const lines = stdinText.split(/\r?\n/).filter((l) => l.length > 0).sort();
    return { exitCode: 0, stdout: lines.length ? lines.join('\n') + '\n' : '', stderr: '' };
  }
  if (name === 'head' || name === 'tail') {
    const count = args[0] === '-n' && args[1] ? Number(args[1]) : 10;
    const lines = stdinText.split(/\r?\n/).filter((l) => l.length > 0);
    const sliced = name === 'head' ? lines.slice(0, count) : lines.slice(-count);
    return { exitCode: 0, stdout: sliced.length ? sliced.join('\n') + '\n' : '', stderr: '' };
  }
  if (name === 'true') {
    return { exitCode: 0, stdout: '', stderr: '' };
  }
  if (name === 'false') {
    return { exitCode: 1, stdout: '', stderr: '' };
  }
  if (name === 'help') {
    return {
      exitCode: 0,
      stdout: 'Builtins: echo, pwd, cd, env, export, unset, alias, history, cat, grep, wc, sort, head, tail, ls, mkdir, touch, true, false, help\n',
      stderr: ''
    };
  }
  return { exitCode: 127, stdout: '', stderr: `${name}: command not found\n` };
}

export function executeShellLine(line: string, env: ShellEnvironment): ShellExecutionResult {
  const trimmed = line.trim();
  if (!trimmed) {
    return { exitCode: 0, stdout: '', stderr: '' };
  }
  env.pushHistory(trimmed);

  const tokens = tokenizeShell(trimmed, env.getEnv());
  const aliases = env.getAliases();
  const chain = parseShellCommand(tokens);

  let lastResult: ShellExecutionResult = { exitCode: 0, stdout: '', stderr: '' };
  const combinedOut: string[] = [];
  const combinedErr: string[] = [];

  for (const entry of chain) {
    if (entry.operator === 'andIf' && lastResult.exitCode !== 0) {
      continue;
    }
    if (entry.operator === 'orIf' && lastResult.exitCode === 0) {
      continue;
    }

    let pipeInput = '';
    for (let i = 0; i < entry.pipeline.commands.length; i += 1) {
      const originalCmd = entry.pipeline.commands[i];
      const expandedAlias = aliases[originalCmd.argv[0]];
      const argv = expandedAlias
        ? [...expandedAlias.split(/\s+/), ...originalCmd.argv.slice(1)]
        : originalCmd.argv;
      const cmd: SimpleCommandNode = { ...originalCmd, argv };

      let currentStdin = pipeInput;
      if (cmd.stdinFile) {
        const fileData = env.readFile(cmd.stdinFile);
        if (fileData === null) {
          lastResult = { exitCode: 1, stdout: '', stderr: `${cmd.stdinFile}: No such file\n` };
          combinedErr.push(lastResult.stderr);
          pipeInput = '';
          break;
        }
        currentStdin = fileData;
      }

      const res = runBuiltin(cmd, currentStdin, env);
      if (res.stderr) {
        combinedErr.push(res.stderr);
      }

      if (cmd.stdoutFile) {
        env.writeFile(cmd.stdoutFile, res.stdout, cmd.appendStdout);
        pipeInput = '';
        lastResult = { exitCode: res.exitCode, stdout: '', stderr: res.stderr };
      } else if (i < entry.pipeline.commands.length - 1) {
        pipeInput = res.stdout;
        lastResult = res;
      } else {
        combinedOut.push(res.stdout);
        lastResult = res;
      }
    }
  }

  return {
    exitCode: lastResult.exitCode,
    stdout: combinedOut.join(''),
    stderr: combinedErr.join('')
  };
}
