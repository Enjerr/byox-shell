import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { VirtualShellEnvironment } from '../adapters/virtual-env.ts';
import { executeShellLine } from '../core/evaluator.ts';

export interface ShellHttpResponse {
  status: number;
  contentType: string;
  body: string;
}

export function createShellDispatcher(): (method: string, rawUrl: string, bodyText?: string) => Promise<ShellHttpResponse> {
  const env = new VirtualShellEnvironment();

  return async (method: string, rawUrl: string, bodyText = ''): Promise<ShellHttpResponse> => {
    const url = rawUrl.split('?')[0];
    if (method === 'GET' && url === '/') {
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>BYOX Shell Playground</title></head><body><h1>BYOX Shell</h1><input id="cmd-input" type="text" value="echo ready" /><button id="exec-btn" type="button">Run</button><pre id="shell-output"></pre></body></html>`;
      return { status: 200, contentType: 'text/html; charset=utf-8', body: html };
    }
    if (method === 'POST' && url === '/api/exec') {
      const payload = bodyText ? (JSON.parse(bodyText) as { command?: string }) : {};
      const result = executeShellLine(payload.command ?? '', env);
      return { status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify(result) };
    }
    if (method === 'GET' && url === '/api/history') {
      return { status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify(env.getHistory()) };
    }
    if (method === 'GET' && url === '/api/env') {
      return { status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify(env.getEnv()) };
    }
    return { status: 404, contentType: 'application/json; charset=utf-8', body: JSON.stringify({ error: 'Not Found' }) };
  };
}

export function createShellServer(): Server {
  const dispatch = createShellDispatcher();
  return createServer((req: IncomingMessage, res: ServerResponse) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      void dispatch(req.method ?? 'GET', req.url ?? '/', Buffer.concat(chunks).toString('utf8')).then((result) => {
        res.writeHead(result.status, { 'content-type': result.contentType });
        res.end(result.body);
      });
    });
  });
}
