// Zero-cost Cloudflare quick-tunnel helper for the mobile Browser-Live-Call & WhatsApp webhooks (no Twilio).
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const URL_RE = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;

/** Locate cloudflared.exe from winget Links or Program Files. */
export function findCloudflared({ env = process.env, exists = existsSync } = {}) {
  const spots = [
    env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links', 'cloudflared.exe'),
    env['ProgramFiles(x86)'] && path.join(env['ProgramFiles(x86)'], 'cloudflared', 'cloudflared.exe'),
    env.ProgramFiles && path.join(env.ProgramFiles, 'cloudflared', 'cloudflared.exe'),
  ].filter(Boolean);
  return spots.find((p) => exists(p)) ?? null;
}

/** Start a quick tunnel to 127.0.0.1:port -> { url, stop() }. */
export function startQuickTunnel({ exe, port, spawnImpl = spawn, timeoutMs = 45_000, onExit = () => {} }) {
  return new Promise((resolve, reject) => {
    const child = spawnImpl(exe, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let seen = '', done = false;
    const finish = (err, url) => {
      if (done) return;
      done = true; clearTimeout(timer);
      if (err) { try { child.kill(); } catch {} reject(err); } else resolve({ url, stop: () => { try { child.kill(); } catch {} } });
    };
    const timer = setTimeout(() => finish(new Error('Der Cloudflare-Tunnel hat keine Adresse geliefert (keine Internetverbindung?).')), timeoutMs);
    const read = (d) => { seen = (seen + d).slice(-4000); const m = seen.match(URL_RE); if (m) finish(null, m[0]); };
    child.stdout?.on('data', read);
    child.stderr?.on('data', read);
    child.on('error', (e) => finish(e));
    child.on('exit', (code) => { onExit(code); finish(new Error(`cloudflared hat sich beendet (${code})`)); });
  });
}

/** Install cloudflared via winget (Cloudflare.cloudflared). */
export function installCloudflared({ spawnImpl = spawn, find = findCloudflared } = {}) {
  return new Promise((resolve) => {
    const child = spawnImpl('winget.exe', ['install', '--id', 'Cloudflare.cloudflared', '-e', '--silent', '--accept-source-agreements', '--accept-package-agreements'], { windowsHide: true, stdio: 'ignore' });
    child.on('error', () => resolve(!!find()));
    child.on('exit', () => resolve(!!find()));
  });
}
