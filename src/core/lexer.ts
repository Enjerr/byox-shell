export type ShellTokenKind =
  | 'word'
  | 'pipe'
  | 'redirOut'
  | 'redirAppend'
  | 'redirIn'
  | 'andIf'
  | 'orIf'
  | 'semi';

export interface ShellToken {
  kind: ShellTokenKind;
  value: string;
}

export function expandEnvVariables(input: string, env: Record<string, string>): string {
  return input.replace(/\$([A-Za-z_][A-Za-z0-9_]*)|\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (_m, a: string | undefined, b: string | undefined) => {
    const key = a ?? b ?? '';
    return env[key] ?? '';
  });
}

export function tokenizeShell(line: string, env: Record<string, string> = {}): ShellToken[] {
  const tokens: ShellToken[] = [];
  let i = 0;
  let current = '';
  let hasWord = false;

  const flushWord = (): void => {
    if (hasWord) {
      tokens.push({ kind: 'word', value: current });
      current = '';
      hasWord = false;
    }
  };

  while (i < line.length) {
    const ch = line[i];
    const next = line[i + 1] ?? '';

    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      flushWord();
      i += 1;
      continue;
    }

    if (ch === '|' && next === '|') {
      flushWord();
      tokens.push({ kind: 'orIf', value: '||' });
      i += 2;
      continue;
    }
    if (ch === '&' && next === '&') {
      flushWord();
      tokens.push({ kind: 'andIf', value: '&&' });
      i += 2;
      continue;
    }
    if (ch === '>' && next === '>') {
      flushWord();
      tokens.push({ kind: 'redirAppend', value: '>>' });
      i += 2;
      continue;
    }
    if (ch === '|') {
      flushWord();
      tokens.push({ kind: 'pipe', value: '|' });
      i += 1;
      continue;
    }
    if (ch === '>') {
      flushWord();
      tokens.push({ kind: 'redirOut', value: '>' });
      i += 1;
      continue;
    }
    if (ch === '<') {
      flushWord();
      tokens.push({ kind: 'redirIn', value: '<' });
      i += 1;
      continue;
    }
    if (ch === ';') {
      flushWord();
      tokens.push({ kind: 'semi', value: ';' });
      i += 1;
      continue;
    }

    if (ch === "'") {
      hasWord = true;
      i += 1;
      while (i < line.length && line[i] !== "'") {
        current += line[i];
        i += 1;
      }
      if (i >= line.length) {
        throw new Error('Unterminated single-quoted string.');
      }
      i += 1;
      continue;
    }

    if (ch === '"') {
      hasWord = true;
      i += 1;
      let segment = '';
      while (i < line.length && line[i] !== '"') {
        if (line[i] === '\\' && i + 1 < line.length) {
          segment += line[i + 1];
          i += 2;
        } else {
          segment += line[i];
          i += 1;
        }
      }
      if (i >= line.length) {
        throw new Error('Unterminated double-quoted string.');
      }
      current += expandEnvVariables(segment, env);
      i += 1;
      continue;
    }

    if (ch === '\\' && i + 1 < line.length) {
      hasWord = true;
      current += line[i + 1];
      i += 2;
      continue;
    }

    hasWord = true;
    let bare = '';
    while (i < line.length && !' \t\n\r|><;&\'"\\'.includes(line[i])) {
      bare += line[i];
      i += 1;
    }
    current += expandEnvVariables(bare, env);
  }

  flushWord();
  return tokens;
}
