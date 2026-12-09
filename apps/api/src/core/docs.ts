import type { INestApplication } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { ServerResponse } from 'node:http';
import { openapi } from './openapi';

const page = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>EST BIKE API</title>
<link rel="stylesheet" href="/docs/assets/swagger-ui.css"></head><body><div id="swagger-ui"></div>
<script src="/docs/assets/swagger-ui-bundle.js"></script><script src="/docs/assets/init.js"></script></body></html>`;

export function registerDocs(app: INestApplication) {
  const adapter = app.getHttpAdapter();
  const assets = dirname(require.resolve('swagger-ui-dist/package.json'));
  adapter.get('/openapi.json', (_req: unknown, res: ServerResponse) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(openapi));
  });
  adapter.get('/docs', (_req: unknown, res: ServerResponse) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(page);
  });
  const files = [
    ['swagger-ui.css', 'text/css', readFileSync(join(assets, 'swagger-ui.css'))],
    ['swagger-ui-bundle.js', 'text/javascript', readFileSync(join(assets, 'swagger-ui-bundle.js'))],
    ['init.js', 'text/javascript', 'SwaggerUIBundle({url:"/openapi.json",dom_id:"#swagger-ui",supportedSubmitMethods:[],validatorUrl:null});'],
  ] as const;
  for (const [file, mime, content] of files) {
    adapter.get('/docs/assets/' + file, (_req: unknown, res: ServerResponse) => {
      res.setHeader('Content-Type', mime);
      res.end(content);
    });
  }
}
