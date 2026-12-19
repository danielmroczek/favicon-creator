# Favicon Creator

A simple, browser-based tool for creating custom favicons for your websites. Design beautiful icons with customizable shapes, colors, and positioning without needing graphic design skills.

## Features

- **Interactive Preview**: See your favicon changes in real-time
- **Material Color Palette**: Pick colors from a swatch grid of the Material
  Colors palette (shades 100–900, no free-form hex entry), with white and black
  as neutral extras at the end. 🎲 randomizes the background pair within a single
  hue, two shade steps apart. **Mouse mode** is the default: a swatch click
  sets the target by mouse button (left = Start, right = End, middle = Icon);
  click a target row to pin just that one, and click it again to release.
- **Icon Library**: Instant search through 1000+ Lucide icons with zero loading time, plus the **Tabler** family (6 000+ icons) in the same search grid — tiles carry an `L`/`T` badge. Tabler icons are stroke-based in a 24×24 viewBox, so the Stroke Width slider drives the real outline thickness and stroke subpaths merge exactly like Lucide. The full Tabler collection JSON is fetched once from jsDelivr (`@iconify-json/tabler`, ~400 KB gzipped) and then served entirely from memory — no per-icon requests, no rate limits.
- **Gradient Angle**: 0° (the default) is the classic diagonal — top-left →
  bottom-right — and the slider rotates the gradient from there. Same visual
  output for the same number across preview and download.
- **Stroke Width**: constant canvas thickness, always absolute — the
  stroke-width attribute is written to the output as-is regardless of Icon
  Size. Steps in 0.25 increments (0.5–4).
- **Size & Position Controls**: Adjust the size and position of your icon elements.
  The icon is always **centered** on the canvas: the **Icon Size** slider sets the
  artwork's maximum dimension — measured from the actual drawing, so tiny
  Tabler `-small`/`-xs` glyphs fill the slider value like any other icon, and
  non-square artwork keeps its aspect ratio around the center. Size matches the
  geometry: with round/square linecaps the stroke ink can extend up to half a
  stroke width past the box. The **X/Y Offset**
  sliders (−24..24, default 0) nudge it from the center — with both at 0 the icon
  is perfectly centered, no button needed.
- **Canonical Output**: Emits favicons that conform to the canonical favicon format
  (see [danielmroczek.github.io/docs/favicon-format.md](https://github.com/danielmroczek/danielmroczek.github.io/blob/main/docs/favicon-format.md))
- **Single Icon Path**: Multi-path icons (including all Lucide icons) are automatically
  flattened into one `<path id="icon">` element, so portfolio generators can handle them
  as a single shape

## Demo

Visit the [live demo](https://danielmroczek.github.io/favicon-creator/) to try it out!

## Usage

1. **Select an Icon**: Choose from the icon grid (Lucide + Tabler)
2. **Customize Colors**: Click a swatch in the Material palette grid. With no
  target pinned (default) the mouse button picks the target — left = Start,
  right = End, middle = Icon. Swatches already in use show a small `S`/`E`/`I`
  badge. Click a target row (Start / End / Icon) to pin writes to that target;
  click it again to release.
3. **Adjust Positioning**: The icon starts centered. Use **Icon Size** to scale it
  symmetrically around the canvas center and **X/Y Offset** to shift it (0 = center).
4. **Download**: Click **Download favicon.svg** to get your favicon file, or
  **Download og-image.png** to get a 1200×630 Open Graph image built from the
  same favicon (full-bleed background, glyph scaled to the image height and
  centred)
5. **Load a favicon back**: Click **Load favicon.svg** next to Download (or
   drop an SVG file onto the preview) to restore a previously generated
   favicon: all sliders, colors and the original icon are read from the
   `fc:*` metadata embedded in the file (see the "Icon Metadata" section in
   `CONTEXT.md` and ADR 0007 in the portfolio repo). SVGs created elsewhere
   carry no such metadata and only produce a console warning.

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Acknowledgments

- Built with **[Alpine.js](https://alpinejs.dev/)** - Lightweight reactive framework for modern UIs
- **[Pico CSS](https://picocss.com/)** - Minimal CSS framework for clean UI
- **[Lucide Icons](https://lucide.dev/)** - Beautiful, consistent icon library (1000+ icons)
- **[Tabler Icons](https://tabler.io/icons)** via the full [Iconify](https://iconify.design) collection data (`@iconify-json/tabler` on jsDelivr) - second icon family, one collection JSON fetched once at startup (no per-icon requests)
- **[Material Colors](https://github.com/carbon-native/carbon-native)** - Palette vendored at
  `docs/lib/material-colors.js` (shades 100–900 only; IIFE, no runtime fetch)
- **[svgpath](https://github.com/fontello/svgpath)** - Transforms baked into path data (pre-bundled IIFE in `docs/svgpath.min.js`)
- Zero build process - pure JavaScript with Alpine.js for instant development
- Output is the canonical favicon format — validate downloads with the portfolio's
  [`check-favicon.mjs`](https://github.com/danielmroczek/danielmroczek.github.io/blob/main/scripts/check-favicon.mjs)
- Uses SVG for high-quality, scalable favicons that work across all browsers
