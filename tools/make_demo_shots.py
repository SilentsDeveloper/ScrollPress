#!/usr/bin/env python3
"""Render the real ScrollPress overlay UI over the demo pages and screenshot it.

Produces docs/assets/demo/selection-en.jpg and selection-fa.jpg - the images
shown at the top of both READMEs. The demo pages in tools/demo/ load the
actual content.js; a small init script fakes the chrome.* APIs the overlay
needs, so the screenshots show the genuine selection UI.

Prerequisites: playwright + its Chromium, and Pillow (tools/requirements.txt).
The Persian page looks best with the Vazirmatn font
(Debian/Ubuntu: `sudo apt install fonts-vazirmatn`); without it the text
falls back to DejaVu Sans, which also works.

Run from the repository root:  python3 tools/make_demo_shots.py
"""
import io
import json
import pathlib

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
DEMO = ROOT / "tools" / "demo"
OUT = ROOT / "docs" / "assets" / "demo"
OUT.mkdir(parents=True, exist_ok=True)


def build_shim(locale: str) -> str:
    """Fake the chrome.* surface content.js expects, with real locale data."""
    messages = json.load(open(ROOT / "_locales" / locale / "messages.json", encoding="utf-8"))
    bidi = "rtl" if locale == "fa" else "ltr"
    return (
        "window.__SP_LOCALE = " + json.dumps(messages, ensure_ascii=False) + ";\n"
        "window.__SP_LOCALE_BIDI = '" + bidi + "';\n"
        """
window.chrome = {
  i18n: {
    getMessage: function (key, subs) {
      if (key === '@@bidi_dir') return window.__SP_LOCALE_BIDI;
      var e = window.__SP_LOCALE[key];
      if (!e) return '';
      var s = e.message;
      if (subs) {
        (Array.isArray(subs) ? subs : [subs]).forEach(function (v, i) {
          s = s.split('$' + (i + 1)).join(String(v));
        });
      }
      return s;
    },
    getUILanguage: function () { return window.__SP_LOCALE_BIDI === 'rtl' ? 'fa' : 'en'; }
  },
  storage: { local: {
    get: function () { return Promise.resolve({}); },
    set: function () { return Promise.resolve(); }
  } },
  runtime: { sendMessage: function () { return Promise.resolve({ ok: true }); } }
};
"""
    )


with sync_playwright() as p:
    browser = p.chromium.launch()
    for locale, page_file in (("en", "page-en.html"), ("fa", "page-fa.html")):
        page = browser.new_page(viewport={"width": 1600, "height": 1000}, device_scale_factor=2)
        page.add_init_script(build_shim(locale))
        page.goto((DEMO / page_file).as_uri())
        page.wait_for_timeout(700)          # let the overlay render + storage promise resolve
        # sanity: overlay host exists and the toolbar is populated
        n = page.evaluate("""() => {
          const host = document.documentElement.lastElementChild;
          const bar = host && host.shadowRoot ? host.shadowRoot.getElementById('bar') : null;
          return bar ? bar.textContent.slice(0, 60) : null;
        }""")
        print(f"[{locale}] overlay bar text:", n)
        if not n:
            raise SystemExit(f"overlay did not render for the {locale} demo page")
        # shoot at 2x, then settle at 1600x1000 for the README
        png = page.screenshot()
        im = Image.open(io.BytesIO(png)).convert("RGB")
        im = im.resize((1600, 1000), Image.LANCZOS)
        out = OUT / f"selection-{locale}.jpg"
        im.save(out, quality=88, optimize=True, progressive=True)
        print("saved", out, out.stat().st_size // 1024, "KB")
        page.close()
    browser.close()
print("done")
