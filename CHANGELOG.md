# Changelog

All notable changes to ScrollPress are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses semantic versioning.

## [Unreleased]

### Added

- CI workflow (`.github/workflows/package.yml`): validates the code, manifest and locale parity; regenerates every brand asset (icons, banner, social preview) and the README demo screenshots from source; and publishes a ready-to-load `scrollpress-*.zip` to the rolling `v1.0.0-beta` pre-release on every push to `main`
- Project landing page (`docs/index.html`) — bilingual (EN/FA), ready for GitHub Pages

### Fixed

- README banner, demo screenshots and extension icons are now built and committed by CI, so the repository front page renders correctly — and a fresh clone loads as an unpacked extension as-is

## [1.0.0-beta] — 2026-12-21

First public beta.

### Added

- Selectable capture width with draggable handles, keyboard nudging (←/→, Shift = 10 px) and exact pixel inputs; auto-snaps to the page's main content column
- Quality modes: Auto (matches the page's native image resolution), 2×, 3×, 4× supersampling
- Page formats: one long page, or sliced at A4 ratio
- Adjustable scroll speed (normal / slow / very slow) for lazy, image-heavy pages
- Option to hide fixed headers and sticky banners during capture
- Pixel-registered stitching of overlapping screenshots for seamless long pages
- Dual-shot calibration that measures the true CSS-pixel to screenshot-pixel mapping (browser zoom and display scaling safe)
- Live page-height tracking for lazy-loading and infinite-scroll pages
- Streaming PDF writer (OPFS) that keeps memory flat even on 200,000-px-tall pages
- Lazy-load forcing for `loading="lazy"` and common `data-src` patterns
- PDFs saved to Downloads, named after the page title and date
- Keyboard shortcut: `Alt+Shift+P`
- Bilingual interface: English and Persian, chosen automatically from the browser language
- CI workflow that validates the code, checks locale parity and packages release builds

### Known issues

- Constantly animating content can produce faint seams between slices
- Anti-debugging sites may refuse capture
- The captured tab must stay in the foreground while scanning
