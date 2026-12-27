/* The game and its races, from one address:  npm start  */
import http from 'node:http';
import os from 'node:os';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { Race } from './race.mjs';

const root = new URL('..', import.meta.url);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const ours = /^\/(index\.html|style\.css|sw\.js|manifest\.webmanifest|(js|fonts|icons)\/[\w/-]+\.\w+)$/;   // and nothing else in the folder

export const serve = ({ port = 8123, ...options } = {}) => new Promise(ready => {
  const races = new Map(), sockets = new WebSocketServer({ noServer: true, maxPayload: 1024 });

  const server = http.createServer(async (req, res) => {
    const path = req.url.split(/[?#]/)[0].replace(/^\/$/, '/index.html');
    const file = ours.test(path) && await readFile(new URL('.' + path, root)).catch(() => null);
    res.writeHead(file ? 200 : 404, { 'content-type': file ? types[extname(path)] || 'text/plain' : 'text/plain', 'cache-control': 'no-cache' });
    res.end(file || 'nobody here');
  });

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, 'http://x'), code = url.pathname.match(/^\/race\/([A-Z]{4})$/)?.[1];
    if (!code) return socket.destroy();
    sockets.handleUpgrade(req, socket, head, ws => {
      if (!races.has(code)) races.set(code, new Race({ ...options, empty: () => races.delete(code) }));
      races.get(code).connect(ws, url.searchParams);
    });
  });

  server.listen(port, () => ready({ port: server.address().port, races, close: () => { for (const ws of sockets.clients) ws.terminate(); server.close(); } }));
});

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  // ROOM=dark npm start   plays one room over and over, for when you're making one.
  const { port } = await serve({ port: +process.env.PORT || 8123, ...(process.env.ROOM && { rooms: process.env.ROOM.split(',') }) });
  console.log(`let me out:  http://localhost:${port}`);
  for (const { address } of Object.values(os.networkInterfaces()).flat().filter(n => n.family === 'IPv4' && !n.internal)) console.log(`on your Wi-Fi:  http://${address}:${port}`);
}
