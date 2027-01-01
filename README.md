<p align="center">
  <img src="docs/assets/banner.png" alt="ScrollPress" width="880">
</p>

<h1 align="center">ScrollPress</h1>

<p align="center">
  <b>The printing press for scrolling pages.</b><br>
  Capture any web page as a razor-sharp PDF — pick the exact width you want, and ScrollPress scans all the way to the very end of the page.
</p>

<p align="center">
  <a href="README.fa.md">فارسی</a>&nbsp;·&nbsp;English&nbsp;·&nbsp;<a href="https://silentsdeveloper.github.io/ScrollPress/">🌐 Website</a>
</p>

<p align="center">
  <a href="https://github.com/SilentsDeveloper/ScrollPress/releases"><img src="https://img.shields.io/badge/version-1.0.0--beta-blue?style=flat-square" alt="version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Source--Available-yellow?style=flat-square" alt="license"></a>
  <a href="https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3"><img src="https://img.shields.io/badge/Manifest-V3-34A853?style=flat-square&logo=googlechrome&logoColor=white" alt="Manifest V3"></a>
  <a href="https://github.com/SilentsDeveloper/ScrollPress/actions/workflows/package.yml"><img src="https://github.com/SilentsDeveloper/ScrollPress/actions/workflows/package.yml/badge.svg?style=flat-square" alt="CI"></a>
  <a href="https://github.com/SilentsDeveloper/ScrollPress/stargazers"><img src="https://img.shields.io/github/stars/SilentsDeveloper/ScrollPress?style=flat-square&color=gold" alt="stars"></a>
</p>

<p align="center">
  <img src="docs/assets/demo/selection-en.jpg" alt="ScrollPress selection overlay — drag the handles to choose your capture width" width="880">
</p>

## Why ScrollPress?

Most “save as PDF” tools give you a re-flowed printout: broken layouts, missing images, sidebars you never wanted. Full-page screenshot tools capture what your *screen* shows — at screen resolution, blurry the moment you zoom in.

ScrollPress takes a different road: it **photographs the real rendered page** — the actual pixels the browser painted — at up to **4× the display resolution**, and lets you choose **exactly which vertical slice** of the page you care about.

- **🎯 Select your width** — drag two handles (or nudge them pixel-by-pixel with the keyboard) and capture just the article, without the sidebars and ad columns. The selection glues itself to the page content, so it survives layout shifts.
- **🔬 True high fidelity** — the capture scale is auto-matched to the page’s native image resolution (up to 4×). Photos come out as sharp as the server sent them.
- **📏 To the very end** — lazy-loaded and “infinite” pages are handled: the page height is re-measured live while scanning, so newly loaded content is never cut off.
- **🧵 Seamless stitching** — consecutive screenshots are aligned by *pixel registration* (the same trick phone “scroll-shot” features use), not by trusting scroll positions.
- **📄 One long page, or A4 slices** — your choice. Perfect for reading later, printing, or archiving.
- **🔒 100% local** — no servers, no accounts, no analytics. Everything happens inside your browser. [Read the privacy note.](PRIVACY.md)

## ✨ Features

- Selectable capture width with draggable, keyboard-nudgable handles (auto-snaps to the page’s main content)
- Quality modes: Auto / 2× / 3× / 4× supersampling
- Page formats: single long page or A4-ratio slices
- Scroll speed control for heavy, image-laden pages
- Hide fixed headers and sticky banners (no repeated navigation bars in your PDF)
- Output named after the page title + date, saved straight to your Downloads folder
- Runs on Chrome, Edge, Brave and other Chromium browsers (116+)
- Bilingual interface — English and فارسی, selected automatically from your browser
- Zero dependencies, no build step — plain, readable vanilla JavaScript

## 📦 Installation

> This is a beta. It is stable on most pages, but expect rough edges — [report anything odd](https://github.com/SilentsDeveloper/ScrollPress/issues).

**From a release (recommended)**

1. Download [`scrollpress-v1.0.0-beta.zip`](https://github.com/SilentsDeveloper/ScrollPress/releases/download/v1.0.0-beta/scrollpress-v1.0.0-beta.zip) from the [Releases](https://github.com/SilentsDeveloper/ScrollPress/releases) page and unzip it.
2. Open `chrome://extensions` (or `edge://extensions`).
3. Turn on **Developer mode** (top-right).
4. Click **Load unpacked** and select the unzipped folder.

**From source**

```bash
git clone https://github.com/SilentsDeveloper/ScrollPress.git
```

Then follow steps 2–4 above, selecting the cloned folder.

## 🚀 How to use

1. Open the page you want to capture.
2. Click the ScrollPress icon, or press **Alt+Shift+P**.
3. Two blue handles appear on the page. ScrollPress guesses the main content column for you — drag the handles if you want a different width, or type exact pixel values. Click a handle and use **←/→** for 1-px nudges (**Shift** = 10 px).
4. Pick your quality, page format and scroll speed.
5. Press **Enter** (or click **Build PDF**).
6. ScrollPress scrolls the page itself, captures overlapping slices, stitches them and writes the PDF.
7. The finished PDF lands in your Downloads folder, named `Page Title 2026-12-21.pdf`.
8. **Esc** cancels at any moment.

## ⚠️ About the “started debugging” banner

During capture Chrome shows a banner: *“ScrollPress started debugging this browser”*. This is expected and safe:

- High-resolution capture requires the [Chrome DevTools Protocol](https://developer.chrome.com/docs/devtools/protocol); the `debugger` permission is how an extension talks to it.
- ScrollPress uses it for exactly one thing: taking screenshots at a higher pixel ratio than your screen.
- Nothing is sent anywhere, and the banner disappears when the capture finishes.
- If you close the banner mid-capture, ScrollPress stops gracefully.

## ⚙️ Capture options

| Option | Values | What it does |
| --- | --- | --- |
| **Quality** | Auto *(recommended)* / 2× / 3× / 4× | How many device pixels per CSS pixel. Auto inspects the page’s images and picks the sharpest sensible scale. |
| **Page format** | One long page / A4 slices | A single very tall PDF page, or sliced at A4 proportions for printing. |
| **Scroll speed** | Normal / Slow *(recommended)* / Very slow | Slower scans give lazy images time to load. Use Very slow on galleries. |
| **Hide fixed elements** | on / off | Hides sticky headers and fixed banners after the first slice so they don’t repeat on every screen. |

## 🔬 Under the hood

A few things ScrollPress does that you can’t see — and that most capture extensions don’t do at all:

- **Dual-shot calibration.** Before scanning, ScrollPress paints two tiny black/white markers, photographs them twice, and *measures* the exact CSS-pixel → screenshot-pixel mapping. Browser zoom, display scaling, scrollbar quirks — all corrected for, never assumed.
- **Pixel-registration stitching.** Each new screenshot is aligned to the previous one by finding the shared band of pixels between them (a classic image-registration pass). If the browser’s scroll position “lies”, the pixels don’t.
- **Live page-height tracking.** The document height is re-read on every step, so infinite-scroll feeds that keep growing (or shrink when banners collapse) are followed to the real end.
- **Streaming PDF writer.** The PDF is assembled tile-by-tile straight to disk (OPFS), so even a 200,000-pixel-tall page never blows up memory.
- **Lazy-load forcing.** `loading="lazy"` and common `data-src` patterns are resolved before capture, so images are actually *in* your PDF.

The whole engine is ~1,000 lines of dependency-free JavaScript across three small files. Fork it, read it, learn from it.

## 🔒 Privacy

ScrollPress collects nothing. No network requests beyond the pages you visit anyway, no accounts, no telemetry. Screenshots are processed entirely inside the browser and written to your own Downloads folder. See [PRIVACY.md](PRIVACY.md) for the full story, including why each permission exists.

## 🐛 Known issues (beta)

- Pages with constant in-view animation (live tickers, autoplaying video) can show faint seams between slices.
- Sites with aggressive anti-debugging may refuse capture.
- The tab must stay in the foreground while scanning — background tabs get throttled by Chrome.
- A few PWAs render into canvases in ways no screenshot tool can fully capture.

Found something? [Open an issue](https://github.com/SilentsDeveloper/ScrollPress/issues) with the page URL and your settings — it makes fixing things much faster.

## 🗺️ Roadmap

- [ ] Chrome Web Store listing
- [ ] Firefox support
- [ ] More languages (bring yours — see [CONTRIBUTING.md](CONTRIBUTING.md))
- [ ] PNG / lossless output mode
- [ ] Custom page sizes (Letter, A3, landscape)

## ❓ FAQ

**Why is the output sharper than Chrome’s “Save as PDF”?**
Print-to-PDF *re-flows* the page into a print layout. ScrollPress photographs the pixels the browser actually rendered, at up to 4× your screen’s density.

**Can it capture a page that loads as I scroll?**
Yes — that’s the live height tracking. Keep “Slow” or “Very slow” scroll speed for image-heavy feeds.

**Where is my file?**
Your Downloads folder, named after the page title and today’s date.

**Does it work in incognito?**
Enable “Allow in incognito” for ScrollPress in `chrome://extensions` first.

**Firefox?**
Not yet — the engine leans on Chromium-only APIs (offscreen documents, the debugger protocol). It’s on the roadmap.

**How is this different from GoFullPage?**
GoFullPage is a great screenshot tool. ScrollPress adds width selection (capture just the column you want), resolution auto-matching to native image quality, pixel-registered stitching, streaming output for extreme page heights — and it’s fully open-source under a source-available license.

## 🤝 Contributing

Bug reports, translation files and pull requests are very welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). Adding a new language is a single JSON file.

We're also looking for translations 🌍 and researching Firefox support 🦊.

## 📄 License

ScrollPress is **free to use — personal or business — but not for sale**, and it must keep its attribution. The full terms live in [LICENSE](LICENSE). In short:

- ✅ Use it on any number of devices, free, forever
- ✅ Share unmodified copies for free
- ✅ Modify it for your own use
- ❌ Sell, relicense or bundle it into a paid product
- ❌ Rebrand it or publish it as your own

<sub>**Keywords** — full-page screenshot · webpage to PDF · PDF capture · scroll capture · long page capture · high-resolution screenshot · print-to-PDF alternative · Chrome extension · browser extension · Chromium · Edge · Brave</sub>

## 👤 Author

**SILENTS** — [GitHub](https://github.com/SilentsDeveloper)

ScrollPress was born from a simple frustration: nothing could save a *specific column* of a very long page without either wrecking the layout or dropping the quality. So the press was built.

If ScrollPress saved you a scroll, consider leaving a ⭐ — it genuinely helps other people find it.
