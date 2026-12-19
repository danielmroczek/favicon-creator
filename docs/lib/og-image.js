// Open Graph image composition — the single algorithm behind the app's
// "Download og-image.png" button.
//
// Turns a square favicon SVG into a landscape Open Graph image:
//   1. the favicon (background + glyph) is scaled so its height equals height
//   2. its background shape is dropped and replaced by a full-bleed rectangle
//      spanning the whole width, filled with the favicon's own fill
//   3. the remaining glyph is centred horizontally on that rectangle
//
// readFavicon() and compose() are pure string/markup functions (no DOM), so
// they run unchanged in the browser and under Node. renderOgImagePng() is the
// browser-only rasteriser: it draws the composed SVG into a <canvas> and
// encodes a 1200×630 PNG (canvas.toBlob), keeping the zero-dependency rule.
//
// Exposed as window.faviconOgImageLib so tests exercise the same code the
// Alpine component uses.
(function () {
  'use strict';

  const DEFAULTS = { width: 1200, height: 630 };

  // ── Reading the favicon ───────────────────────────────────────────────────

  const TAG_OR_COMMENT = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<(\/?)([A-Za-z][\w:.-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  const OPEN_TAG = /^<\s*([A-Za-z][\w:.-]*)((?:[^>"']|"[^"]*"|'[^']*')*)/;

  /** Splits the inner markup of an element into its complete top-level children. */
  function splitTopLevel(inner) {
    const nodes = [];
    let depth = 0;
    let start = 0;
    let match;
    TAG_OR_COMMENT.lastIndex = 0;
    while ((match = TAG_OR_COMMENT.exec(inner))) {
      if (match[0].startsWith('<!')) continue;
      if (match[1] === '/') {
        if (--depth === 0) nodes.push(inner.slice(start, TAG_OR_COMMENT.lastIndex));
        continue;
      }
      if (/\/\s*$/.test(match[3])) {
        if (depth === 0) nodes.push(match[0]);
        continue;
      }
      if (depth === 0) start = match.index;
      depth++;
    }
    return nodes;
  }

  function tagName(node) {
    const match = OPEN_TAG.exec(node);
    return match ? match[1].toLowerCase() : '';
  }

  function parseAttrs(node) {
    const head = OPEN_TAG.exec(node);
    const attrs = {};
    if (!head) return attrs;
    const re = /([A-Za-z_:][\w:.-]*)\s*=\s*("([^"]*)"|'([^']*)')/g;
    let match;
    while ((match = re.exec(head[2]))) attrs[match[1]] = match[3] ?? match[4];
    return attrs;
  }

  function num(value) {
    const parsed = parseFloat(String(value));
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  function fillOf(node) {
    const attrs = parseAttrs(node);
    const style = /style\s*=\s*("([^"]*)"|'([^']*)')/.exec(node);
    const styleFill = style && /(?:^|;)\s*fill\s*:\s*([^;]+)/.exec(style[2] ?? style[3]);
    const fill = attrs.fill ?? (styleFill ? styleFill[1].trim() : undefined);
    return fill && fill !== 'none' ? fill : undefined;
  }

  function readFavicon(svgText) {
    const svgOpen = /<svg\b((?:[^>"']|"[^"]*"|'[^']*')*)>/i.exec(svgText);
    const closeIndex = svgText.toLowerCase().lastIndexOf('</svg>');
    if (!svgOpen || closeIndex < 0) throw new Error('input is not a complete SVG document');

    const svgAttrs = parseAttrs(svgOpen[0]);
    let [x, y, w, h] = (svgAttrs.viewBox || '').trim().split(/[\s,]+/).map(Number);
    if (![x, y, w, h].every(Number.isFinite)) {
      x = y = 0;
      w = num(svgAttrs.width);
      h = num(svgAttrs.height);
    }
    if (!w || !h) throw new Error('cannot determine the favicon size (viewBox/width/height)');

    return {
      nodes: splitTopLevel(svgText.slice(svgOpen.index + svgOpen[0].length, closeIndex)),
      viewBox: { x, y, w, h },
    };
  }

  // ── Composing the Open Graph SVG ──────────────────────────────────────────

  const NON_RENDERING = new Set(['defs', 'title', 'desc', 'metadata', 'style']);
  const near = (a, b) => a !== undefined && b !== undefined && Math.abs(a - b) <= 0.5;

  function coversCanvas(node, viewBox) {
    const attrs = parseAttrs(node);
    const { x, y, w, h } = viewBox;
    switch (tagName(node)) {
      case 'rect':
        return near(num(attrs.x) ?? 0, x) && near(num(attrs.y) ?? 0, y)
          && near(num(attrs.width), w) && near(num(attrs.height), h);
      case 'circle': {
        const r = num(attrs.r) ?? 0;
        return near(num(attrs.cx) ?? 0, x + w / 2) && near(num(attrs.cy) ?? 0, y + h / 2)
          && near(r * 2, w) && near(r * 2, h);
      }
      case 'ellipse': {
        const rx = num(attrs.rx) ?? 0;
        const ry = num(attrs.ry) ?? 0;
        return near(num(attrs.cx) ?? 0, x + w / 2) && near(num(attrs.cy) ?? 0, y + h / 2)
          && near(rx * 2, w) && near(ry * 2, h);
      }
      default:
        return false;
    }
  }

  function findBackground(nodes, viewBox, override) {
    for (const node of nodes) {
      if (NON_RENDERING.has(tagName(node)) || !coversCanvas(node, viewBox)) continue;
      return { node, fill: override ?? fillOf(node) ?? '#ffffff' };
    }
    return { node: undefined, fill: override ?? '#ffffff' };
  }

  const round = (n) => Math.round(n * 1e6) / 1e6;

  /** Re-indents a markup fragment so the composed SVG stays readable. */
  function reindent(text, base) {
    const lines = text.split('\n').map((line) => line.trim());
    while (lines.length && lines[0] === '') lines.shift();
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    const depth = [];
    return lines
      .map((line) => {
        if (/^<\//.test(line)) depth.pop();
        const result = ' '.repeat(base + depth.length * 2) + line;
        if (/^<[^/!]/.test(line) && !/\/>$/.test(line) && !/<\/[^>]+>$/.test(line)) depth.push(line);
        return result;
      })
      .join('\n');
  }

  function compose({ nodes, viewBox }, { width = DEFAULTS.width, height = DEFAULTS.height, bg } = {}) {
    const background = findBackground(nodes, viewBox, bg);
    const defs = nodes.filter((node) => tagName(node) === 'defs');
    const glyph = nodes.filter((node) => node !== background.node && tagName(node) !== 'defs');

    // Uniform scale to the target height; the box is then centred horizontally.
    const scale = height / viewBox.h;
    const offsetX = (width - viewBox.w * scale) / 2 - viewBox.x * scale;
    const offsetY = -viewBox.y * scale;

    // The composed SVG is an intermediate rasterisation source only — it is
    // never saved or emitted as a canonical favicon, so the canonical "no
    // transform attributes" rule does not apply here.
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
${defs.map((defsNode) => reindent(defsNode, 2) + '\n').join('')}  <rect width="${width}" height="${height}" fill="${background.fill}" />
  <g transform="translate(${round(offsetX)} ${round(offsetY)}) scale(${round(scale)})">
${glyph.map((node) => reindent(node, 4)).join('\n')}
  </g>
</svg>
`;

    return { svg, fill: background.fill, hasBackground: Boolean(background.node) };
  }

  // ── Browser rasterisation (canvas → PNG) ──────────────────────────────────

  /** Loads an SVG string as an <img> via a same-origin Blob URL. */
  function loadSvgImage(svg) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('failed to load the composed Open Graph SVG'));
      };
      image.src = url;
    });
  }

  /**
   * Build the landscape Open Graph PNG for a favicon SVG string.
   * Returns a Promise<Blob> of type image/png, 1200×630 (the Open Graph /
   * Twitter large-card standard). Pure algorithm in compose(); this only
   * rasterises the composed SVG with the browser's own SVG renderer.
   */
  async function renderOgImagePng(faviconSvg) {
    const { width, height } = DEFAULTS;
    const { svg } = compose(readFavicon(faviconSvg), DEFAULTS);

    const image = await loadSvgImage(svg);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    // alpha:false gives an opaque RGB PNG — the composed SVG always paints a
    // full-bleed background rect, so there is no transparency to preserve.
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D canvas context unavailable');
    ctx.drawImage(image, 0, 0, width, height);

    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))),
        'image/png'
      );
    });
  }

  window.faviconOgImageLib = {
    DEFAULTS,
    readFavicon,
    compose,
    renderOgImagePng,
  };
})();
