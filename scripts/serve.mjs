import './build.mjs';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
const mime = {
  'bitter-OFL.txt': 'text/plain',
  'index.html': 'text/html;charset=utf-8',
  'app.js': 'text/javascript',
  'app.css': 'text/css',
  'three-license.txt': 'text/plain',
};
const api = existsSync('./src/api.ts') ? (await import('../src/api.ts')).handle : null;
const port = Number(process.env.PORT ?? 4173);
export function listen(port = 0) {
  const listener = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    try {
      const path = (req.url || '/').split('?')[0];
      if (api && path === '/api/lab' && req.method === 'POST') {
        if (req.headers['content-type']?.split(';')[0] !== 'application/json') return fail(415);
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 32768) return fail(413);
          chunks.push(chunk);
        }
        const result = api(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify(result));
      }
      const f = path === '/' ? 'index.html' : path.slice(1);
      if (!['GET', 'HEAD'].includes(req.method) || !Object.hasOwn(mime, f)) return fail(404);
      res.setHeader('Content-Type', mime[f]);
      res.end(await readFile('dist/' + f));
    } catch {
      fail(400);
    }
    function fail(code) {
      res.writeHead(code, { 'Content-Type': 'application/json' });
      res.end('{"error":"Request refused"}');
    }
  });
  return new Promise((ok, fail) => {
    listener.once('error', fail);
    listener.listen(port, '127.0.0.1', () => ok(listener));
  });
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const srv = await listen(port);
  console.log('Ready on http://127.0.0.1:' + srv.address().port);
}
