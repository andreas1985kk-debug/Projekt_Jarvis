// Live-Vision screen privacy switch (`T038`): replaces blacklisted Windows apps with black placeholder frames while audio continues.
export const BLACK_FRAME_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

export const DEFAULT_WINDOW_BLACKLIST = [
  { processName: 'keepass', titleRegex: 'keepass|\\.kdbx' },
  { processName: '1password', titleRegex: '1password' },
  { processName: 'bitwarden', titleRegex: 'bitwarden' },
  { titleRegex: 'online-banking|sparkasse|volksbank|ing-diba|dkb|comdirect|paypal|elster|steuer' },
];

/** Check active foreground window `{ app, title, url }` against `PrivacyPolicy.windowBlacklist`. */
export function matchBlacklistedWindow(win, policy = {}) {
  if (!win) return { blocked: false, rule: null };
  const app = String(win.app ?? '').toLowerCase();
  const title = `${win.title ?? ''} ${win.url ?? ''}`.toLowerCase();
  const rules = [...DEFAULT_WINDOW_BLACKLIST, ...(Array.isArray(policy?.windowBlacklist) ? policy.windowBlacklist : [])];
  for (const r of rules) {
    const procHit = r.processName ? app.includes(String(r.processName).toLowerCase()) : false;
    let titleHit = false;
    if (r.titleRegex) { try { titleHit = new RegExp(r.titleRegex, 'i').test(title); } catch {} }
    if (procHit || titleHit) return { blocked: true, rule: r.processName || r.titleRegex };
  }
  return { blocked: false, rule: null };
}

/** Guard screen capture: emit black placeholder frame on blacklist hit while keeping audio active. */
export function guardScreenCapture(win, { captureFrame, policy } = {}) {
  const hit = matchBlacklistedWindow(win, policy);
  if (hit.blocked) {
    return {
      masked: true, placeholderMode: 'black_frame', audioActive: true, rule: hit.rule,
      image: { mediaType: 'image/jpeg', data: BLACK_FRAME_BASE64 },
    };
  }
  return { masked: false, placeholderMode: null, audioActive: true, image: captureFrame ? captureFrame() : null };
}
