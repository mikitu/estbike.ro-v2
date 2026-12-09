import { randomUUID } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import type { IncomingMessage, ServerResponse } from 'node:http';

const requests = new AsyncLocalStorage<string>();
export const currentRequestId = () => requests.getStore();

export function requestMiddleware(environment: string, logLevel: string) {
  return (request: IncomingMessage, response: ServerResponse, next: () => void) => {
    const suppliedId = request.headers['x-request-id'];
    const id = typeof suppliedId === 'string' && /^[a-zA-Z0-9._-]{1,100}$/.test(suppliedId) ? suppliedId : randomUUID();
    const start = performance.now();
    response.removeHeader('X-Powered-By');
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('X-Request-Id', id);
    response.once('finish', () => {
      const level = response.statusCode >= 500 ? 'error' : 'info';
      if (logLevel === 'silent' || (logLevel === 'error' && level !== 'error')) return;
      const entry = {
        timestamp: new Date().toISOString(), level, application: 'estbike-api', environment, requestId: id,
        method: request.method, statusCode: response.statusCode, durationMs: Math.round(performance.now() - start),
      };
      const stream = level === 'error' ? process.stderr : process.stdout;
      stream.write(JSON.stringify(entry) + '\n');
    });
    requests.run(id, next);
  };
}
