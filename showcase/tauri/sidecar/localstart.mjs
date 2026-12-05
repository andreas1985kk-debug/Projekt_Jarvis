// The local chat model's own server (llama-server, as Bonsai runs) is started by Jarvis when he is set to it and it
// isn't running: with the start script found next to it the last time it ran. While it loads, `onLevel` reports 0–4
// (the HUD's four bars): 1 started, 2 the server answers, 3 most of the usual load time passed, 4 ready.
import { readFileSync, writeFileSync } from 'node:fs';
import { launchScript, serverScript } from './comfy.mjs';

/** A server Jarvis can start: one the user added, on this PC. */
export const startable = (server) => !!server?.custom && /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?\//.test(String(server.baseUrl));
/** Where llama-server answers whether its model is loaded (200) or still loading (503). */
export const healthUrl = (baseUrl) => `${new URL(baseUrl).origin}/health`;

export function createLocalStarter({ file, win = process.platform === 'win32', find = serverScript, launch = launchScript,
  fetchImpl = fetch, now = () => Date.now(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), onLevel = () => {}, maxMs = 240_000 } = {}) {
  const read = () => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return {}; } };
  const write = (m) => { try { writeFileSync(file, JSON.stringify(m)); } catch {} };
  const health = (url) => fetchImpl(url, { signal: AbortSignal.timeout(2000) }).then((r) => r.status, () => 0);
  let starting = null, noted = false;
  /** Notes the running server's start script, for the next time it is down. */
  async function remember() {
    if (!win) return;
    const { script } = await find().catch(() => ({}));
    if (script && script !== read().script) write({ ...read(), script });
  }
  /** Up already, or started and loaded. → true when it answers ready. `paused()`: closed for pictures, leave it. */
  function ensure(baseUrl, { paused = () => false, log = () => {} } = {}) {
    return starting ??= (async () => {
      const url = healthUrl(baseUrl);
      if (await health(url) === 200) { onLevel(4); if (!noted) { noted = true; await remember(); } return true; }
      const m = read();
      if (!win || !m.script || paused()) { onLevel(0); return false; }
      const t0 = now(), usual = Math.max(10_000, Number(m.loadMs) || 30_000);
      launch(m.script); // its script starts no second server when one runs already
      log({ started: m.script });
      onLevel(1);
      for (let code = 0; now() - t0 < maxMs; await sleep(1000)) {
        code = await health(url);
        if (code === 200) { write({ ...read(), loadMs: now() - t0 }); log({ ready: now() - t0 }); onLevel(4); return true; }
        onLevel(!code ? 1 : now() - t0 > usual * 0.6 ? 3 : 2);
      }
      log({ failed: maxMs });
      onLevel(0);
      return false;
    })().finally(() => { starting = null; });
  }
  return { remember, ensure, script: () => read().script ?? null };
}
