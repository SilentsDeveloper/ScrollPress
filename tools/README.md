# Asset sources

Every image in this repository - the icon set, the README banner, the social
preview and the demo screenshots - is built from source by the two scripts in
this directory. Nothing is hand-edited afterwards, so any of them can be
regenerated or restyled with a single command.

| Script | Output |
| --- | --- |
| `make_assets.py` | `icons/*.png`, `docs/assets/icon256.png`, `docs/assets/banner.png`, `docs/assets/social-preview.png` (background art: `assets/banner-raw.webp`) |
| `make_demo_shots.py` | `docs/assets/demo/selection-en.jpg`, `docs/assets/demo/selection-fa.jpg` |

## Regenerating

```bash
python3 -m pip install -r tools/requirements.txt
python3 -m playwright install --with-deps chromium

python3 tools/make_assets.py
python3 tools/make_demo_shots.py
```

Fonts - `make_assets.py` needs **Carlito**, and the Persian demo page looks
best with **Vazirmatn** (without it the page falls back to DejaVu Sans):

```bash
sudo apt install fonts-crosextra-carlito fonts-vazirmatn
```

## Demo pages

`demo/page-en.html` and `demo/page-fa.html` are small self-contained mock
articles. They load the real `content.js`, and `make_demo_shots.py` injects a
tiny shim that fakes the `chrome.*` APIs - so the README screenshots show the
genuine selection overlay, not a mock-up of it.
