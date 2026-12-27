/* The same races on Cloudflare: one Durable Object per room code. Put it online with  npm run deploy  */
import { Race } from './race.mjs';

export class RaceRoom {
  constructor() { this.race = null; }
  async fetch(request) {
    const [theirs, ours] = Object.values(new WebSocketPair());
    ours.accept();
    this.race ??= new Race({ empty: () => { this.race = null; } });
    this.race.connect(ours, new URL(request.url).searchParams);
    return new Response(null, { status: 101, webSocket: theirs });
  }
}

/* The game's own files are served before this is asked (see wrangler.toml). */
export default {
  fetch(request, env) {
    const code = new URL(request.url).pathname.match(/^\/race\/([A-Z]{4})$/)?.[1];
    if (!code || request.headers.get('upgrade') !== 'websocket') return new Response('nobody here', { status: 404 });
    return env.RACES.get(env.RACES.idFromName(code)).fetch(request);
  },
};
