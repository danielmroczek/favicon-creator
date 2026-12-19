// Tests for `docs/lib/og-image.js` — the shared seam that turns a square
// favicon SVG into a landscape Open Graph image (used by the app's
// "Download og-image.png" button).
//
// The composed SVG is asserted structurally (canvas size, full-bleed
// background, glyph transform), so a regression in the scaling rule,
// the rounded-corner removal or the background detection fails loudly.
// Rasterisation itself needs a browser and is not exercised here.
//
// Run:  node tests/og-image.test.mjs
import assert from 'node:assert/strict';

// The lib is a browser IIFE (no module system), so load it under Node with a
// window shim — same pattern as tests/build-favicon.test.mjs.
const mainWindow = {};
globalThis.window = mainWindow;
await import('../docs/lib/og-image.js');
const { compose, readFavicon } = mainWindow.faviconOgImageLib;
assert.ok(typeof compose === 'function' && typeof readFavicon === 'function', 'og-image lib did not expose its API');

// Generic 32×32 favicon shape: rounded gradient rect + glyph in a nested
// transform group (not the app's canonical output — that one bakes transforms
// into path data and is covered by the CANONICAL fixture below).
const FAVICON = `<svg width="32" height="32" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
    <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#93c5fd"/>
            <stop offset="100%" stop-color="#60a5fa"/>
        </linearGradient>
    </defs>
    <rect width="32" height="32" rx="4" fill="url(#bg)" />
    <g transform="translate(4,4) scale(1.5)">
        <path d="M7 3V0H9V3H7Z" fill="white"/>
        <path d="M9 13V16H7V13H9Z" fill="white"/>
    </g>
</svg>`;

const SIZE = { width: 1200, height: 630 };

// ── Canvas + full-bleed background ───────────────────────────────────────────
{
  const { svg, fill, hasBackground } = compose(readFavicon(FAVICON), SIZE);
  assert.equal(hasBackground, true, 'the rounded rect should be detected as background');
  assert.equal(fill, 'url(#bg)', 'the background fill should come from the favicon');

  assert.match(svg, /<svg[^>]*width="1200"[^>]*height="630"[^>]*viewBox="0 0 1200 630"/);
  assert.match(svg, /<rect width="1200" height="630" fill="url\(#bg\)" \/>/, 'full-bleed background');
  assert.ok(svg.includes('<linearGradient id="bg"'), 'gradient defs must survive');

  // Rounded corners are dropped: the only rect is the square-cornered bleed.
  assert.equal((svg.match(/<rect /g) || []).length, 1, 'the favicon rect must be replaced');
  assert.ok(!/rx=/.test(svg), 'rounded corners must not survive');
}

// ── Glyph scaling + centring ────────────────────────────────────────────────
{
  const { svg } = compose(readFavicon(FAVICON), SIZE);
  // 630 / 32 = 19.6875; (1200 - 32 * 19.6875) / 2 = 285
  assert.ok(svg.includes('translate(285 0) scale(19.6875)'), 'glyph must be scaled to height and centred');
  assert.ok(svg.includes('<g transform="translate(4,4) scale(1.5)">'), 'the favicon glyph group must be kept');
}

// ── Custom size keeps the height-driven scale ───────────────────────────────
{
  const { svg } = compose(readFavicon(FAVICON), { width: 800, height: 400 });
  assert.match(svg, /<rect width="800" height="400"/);
  // 400 / 32 = 12.5; (800 - 32 * 12.5) / 2 = 200
  assert.ok(svg.includes('translate(200 0) scale(12.5)'));
}

// ── Background override ─────────────────────────────────────────────────────
{
  const { svg, fill } = compose(readFavicon(FAVICON), { ...SIZE, bg: '#ff0000' });
  assert.equal(fill, '#ff0000');
  assert.ok(svg.includes('<rect width="1200" height="630" fill="#ff0000" />'));
}

// ── Missing size is a loud error ────────────────────────────────────────────
{
  assert.throws(
    () => readFavicon('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h1v1z"/></svg>'),
    /cannot determine the favicon size/
  );
}

// ── No full-bleed shape: warn-worthy, not fatal ─────────────────────────────
{
  const glyphOnly = '<svg viewBox="0 0 24 24"><path d="M0 0h1v1z"/></svg>';
  const { hasBackground, fill } = compose(readFavicon(glyphOnly), SIZE);
  assert.equal(hasBackground, false);
  assert.equal(fill, '#ffffff', 'falls back to white');
}

// ── Non-zero viewBox origin is honoured on both axes ────────────────────────
{
  const offsetViewBox = `<svg viewBox="8 4 32 32">
    <rect x="8" y="4" width="32" height="32" fill="#123456"/>
    <path d="M10 6h1v1z" fill="white"/>
  </svg>`;
  const { svg, hasBackground, fill } = compose(readFavicon(offsetViewBox), SIZE);
  assert.equal(hasBackground, true, 'rect at the viewBox origin is the background');
  assert.equal(fill, '#123456');
  // scale = 630/32 = 19.6875; offsetX = 285 - 8*19.6875 = 127.5; offsetY = -4*19.6875 = -78.75
  assert.ok(svg.includes('translate(127.5 -78.75) scale(19.6875)'), 'viewBox origin offsets both axes');
}

// ── A shape that does not start at the viewBox origin is not the background ─
{
  const offRect = '<svg viewBox="0 0 32 32"><rect x="16" width="32" height="32" fill="#123456"/><path d="M0 0h1v1z"/></svg>';
  const { hasBackground } = compose(readFavicon(offRect), SIZE);
  assert.equal(hasBackground, false, 'a rect offset from the origin does not cover the canvas');
}

// ── Real canonical favicon (metadata + gradient defs + path#icon) ───────────
{
  // Exact shape emitted by lib/favicon.js — proves the app's own output
  // composes cleanly: metadata is skipped as background, the gradient defs
  // survive, the rounded rect is replaced by a full-bleed rect and the
  // single icon path is scaled into the centred glyph group.
  const CANONICAL = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">

  <metadata xmlns:fc="https://danielmroczek.github.io/favicon-creator">
    <fc:iconFamily>lucide</fc:iconFamily>
    <fc:iconName>house</fc:iconName>
    <fc:gradientStart>#2196f3</fc:gradientStart>
    <fc:gradientEnd>#1e88e5</fc:gradientEnd>
    <fc:iconColor>#ffffff</fc:iconColor>
    <fc:iconSize>21</fc:iconSize>
  </metadata>

  <defs>
    <linearGradient id="gradient" x1="20%" y1="20%" x2="80%" y2="80%">
      <stop stop-color="#2196f3"/>
      <stop offset="1" stop-color="#1e88e5"/>
    </linearGradient>
  </defs>

  <rect width="32" height="32" rx="4" fill="url(#gradient)"/>

  <path id="icon" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M10 10L22 22"/>

</svg>`;
  const { svg, fill, hasBackground } = compose(readFavicon(CANONICAL), SIZE);
  assert.equal(hasBackground, true, 'canonical favicon background rect is detected');
  assert.equal(fill, 'url(#gradient)', 'canonical gradient fill becomes the full-bleed fill');
  assert.match(svg, /<rect width="1200" height="630" fill="url\(#gradient\)" \/>/);
  assert.ok(svg.includes('<linearGradient id="gradient"'), 'gradient defs survive');
  assert.ok(svg.includes('<path id="icon"'), 'glyph path is carried into the composed SVG');
  assert.ok(svg.includes('translate(285 0) scale(19.6875)'), 'glyph is height-scaled and centred');
  assert.ok(!/rx=/.test(svg), 'rounded corners are dropped');
}

console.log('og-image: all assertions passed');
