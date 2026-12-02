import type { ShellEnvironment } from '../core/evaluator.ts';

export class VirtualShellEnvironment implements ShellEnvironment {
  private cwd = '/workspace';
  private readonly env: Record<string, string> = { HOME: '/workspace', USER: 'byox' };
  private readonly aliases: Record<string, string> = {};
  private readonly history: string[] = [];
  private readonly files = new Map<string, string>();
  private readonly dirs = new Set<string>(['/', '/workspace']);

  private resolvePath(target: string): string {
    const raw = target.startsWith('/') ? target : `${this.cwd}/${target}`;
    const parts: string[] = [];
    for (const seg of raw.split('/')) {
      if (!seg || seg === '.') {
        continue;
      }
      if (seg === '..') {
        parts.pop();
      } else {
        parts.push(seg);
      }
    }
    return '/' + parts.join('/');
  }

  getCwd(): string {
    return this.cwd;
  }

  setCwd(dir: string): void {
    const resolved = this.resolvePath(dir);
    if (!this.dirs.has(resolved)) {
      throw new Error(`cd: ${dir}: No such directory`);
    }
    this.cwd = resolved;
  }

  getEnv(): Record<string, string> {
    return { ...this.env };
  }

  setEnvVar(key: string, value: string): void {
    this.env[key] = value;
  }

  unsetEnvVar(key: string): void {
    delete this.env[key];
  }

  getAliases(): Record<string, string> {
    return { ...this.aliases };
  }

  setAlias(name: string, expansion: string): void {
    this.aliases[name] = expansion;
  }

  getHistory(): string[] {
    return [...this.history];
  }

  pushHistory(line: string): void {
    this.history.push(line);
  }

  readFile(path: string): string | null {
    return this.files.get(this.resolvePath(path)) ?? null;
  }

  writeFile(path: string, content: string, append: boolean): void {
    const resolved = this.resolvePath(path);
    const parent = resolved.slice(0, resolved.lastIndexOf('/')) || '/';
    this.dirs.add(parent);
    const prev = append ? this.files.get(resolved) ?? '' : '';
    this.files.set(resolved, prev + content);
  }

  listDir(path?: string): string[] {
    const target = this.resolvePath(path ?? this.cwd);
    const prefix = target === '/' ? '/' : target + '/';
    const items = new Set<string>();
    for (const dir of this.dirs) {
      if (dir.startsWith(prefix) && dir !== target) {
        const rest = dir.slice(prefix.length).split('/')[0];
        if (rest) {
          items.add(rest + '/');
        }
      }
    }
    for (const file of this.files.keys()) {
      if (file.startsWith(prefix)) {
        const rest = file.slice(prefix.length).split('/')[0];
        if (rest) {
          items.add(rest);
        }
      }
    }
    return Array.from(items).sort();
  }

  makeDir(path: string): void {
    this.dirs.add(this.resolvePath(path));
  }
}
