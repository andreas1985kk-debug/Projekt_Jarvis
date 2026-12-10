// Edition registry shared by Desktop, Panel, Onboarding and 3D Studio.
// Keeps Unibody MK-IV and Original Pixel-LED cleanly separated so either or both can be installed/switched.
(() => {
  'use strict';
  const manifestRaw = typeof globalThis !== 'undefined' ? globalThis.__JARVIS_EDITION_MANIFEST__ : null;
  const DEFAULT_MANIFEST = {
    edition: 'both', // 'both' | 'unibody' | 'classic'
    defaultStyle: 'unibody',
    availableStyles: ['unibody', 'classic'],
  };

  function normalizeManifest(m) {
    const src = m && typeof m === 'object' ? m : {};
    const list = Array.isArray(src.availableStyles)
      ? src.availableStyles.filter((x) => x === 'unibody' || x === 'classic')
      : [];
    const availableStyles = list.length ? [...new Set(list)] : [...DEFAULT_MANIFEST.availableStyles];
    const edition = availableStyles.length === 1 ? availableStyles[0] : (src.edition === 'unibody' || src.edition === 'classic' ? src.edition : 'both');
    const defaultStyle = availableStyles.includes(src.defaultStyle) ? src.defaultStyle : availableStyles[0];
    return { edition, defaultStyle, availableStyles };
  }

  const manifest = normalizeManifest(manifestRaw);
  const EDITIONS = Object.freeze({
    unibody: {
      id: 'unibody',
      label: 'Webdesign & 3D-Roboter',
      badge: 'Schiefer-Glas + Torso-Bot',
      summary: 'Klares Schieferblau-Glas Webdesign, 3D-Torso-Roboter mit Visor-Gesicht & Text-Display sowie Schnellmenü.',
    },
    classic: {
      id: 'classic',
      label: 'Original (Pixel-LED)',
      badge: 'Roamies Retro-LED',
      summary: 'Klassischer Pixel-LED-Sidekick mit Retro-Terminal-Look und bestehendem UI.',
    },
  });

  function coerceStyle(style) {
    return manifest.availableStyles.includes(style) ? style : manifest.defaultStyle;
  }

  function applyDocumentStyle(style, finish, model) {
    if (typeof document === 'undefined' || !document.documentElement) return;
    const effective = coerceStyle(style);
    document.documentElement.dataset.uiStyle = effective;
    if (document.body) document.body.dataset.uiStyle = effective;
    if (finish === 'spaceblack' || finish === 'titanium' || finish === 'crimson' || finish === 'silver' || finish === 'gold') {
      document.documentElement.dataset.unibodyFinish = finish;
      if (document.body) document.body.dataset.unibodyFinish = finish;
    }
    if (model === 'head' || model === 'marvin') {
      document.documentElement.dataset.unibodyModel = model;
      if (document.body) document.body.dataset.unibodyModel = model;
    }
  }

  const api = {
    manifest,
    EDITIONS,
    coerceStyle,
    canSwitch: () => manifest.availableStyles.length > 1,
    hasEdition: (id) => manifest.availableStyles.includes(id),
    applyDocumentStyle,
  };

  applyDocumentStyle(manifest.defaultStyle, 'spaceblack');

  if (typeof globalThis !== 'undefined') globalThis.JarvisEdition = api;
  if (typeof window !== 'undefined') {
    window.Jarvis = window.Jarvis || {};
    window.Jarvis.edition = api;
  }
})();
