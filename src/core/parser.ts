import type { ShellToken } from './lexer.ts';

export interface SimpleCommandNode {
  argv: string[];
  stdinFile: string | null;
  stdoutFile: string | null;
  appendStdout: boolean;
}

export interface PipelineNode {
  commands: SimpleCommandNode[];
}

export interface CommandChainEntry {
  operator: 'start' | 'andIf' | 'orIf' | 'semi';
  pipeline: PipelineNode;
}

export function parseShellCommand(tokens: ShellToken[]): CommandChainEntry[] {
  if (tokens.length === 0) {
    return [];
  }

  const entries: CommandChainEntry[] = [];
  let idx = 0;
  let nextOperator: 'start' | 'andIf' | 'orIf' | 'semi' = 'start';

  while (idx < tokens.length) {
    const pipeline: SimpleCommandNode[] = [];

    while (idx < tokens.length) {
      const cmd: SimpleCommandNode = {
        argv: [],
        stdinFile: null,
        stdoutFile: null,
        appendStdout: false
      };

      while (idx < tokens.length) {
        const tok = tokens[idx];
        if (tok.kind === 'pipe' || tok.kind === 'andIf' || tok.kind === 'orIf' || tok.kind === 'semi') {
          break;
        }
        if (tok.kind === 'redirIn') {
          const target = tokens[idx + 1];
          if (!target || target.kind !== 'word') {
            throw new Error('Expected filename after "<".');
          }
          cmd.stdinFile = target.value;
          idx += 2;
          continue;
        }
        if (tok.kind === 'redirOut' || tok.kind === 'redirAppend') {
          const target = tokens[idx + 1];
          if (!target || target.kind !== 'word') {
            throw new Error('Expected filename after ">" or ">>".');
          }
          cmd.stdoutFile = target.value;
          cmd.appendStdout = tok.kind === 'redirAppend';
          idx += 2;
          continue;
        }
        cmd.argv.push(tok.value);
        idx += 1;
      }

      if (cmd.argv.length === 0) {
        throw new Error('Empty command in pipeline.');
      }
      pipeline.push(cmd);

      if (idx < tokens.length && tokens[idx].kind === 'pipe') {
        idx += 1;
        continue;
      }
      break;
    }

    entries.push({ operator: nextOperator, pipeline: { commands: pipeline } });

    if (idx < tokens.length) {
      const sep = tokens[idx];
      if (sep.kind === 'andIf' || sep.kind === 'orIf' || sep.kind === 'semi') {
        nextOperator = sep.kind;
        idx += 1;
      }
    }
  }

  return entries;
}
