# Contributing to ScrollPress

Thanks for wanting to help — the press runs on community steam.

## Reporting bugs

Open an issue with:

1. The URL of the page (if public) or a description of the page type
2. Your settings (quality / page format / scroll speed)
3. Chrome version and OS
4. What you expected vs. what you got (a screenshot of the broken output helps a lot)
5. Console output, if any: `chrome://extensions` → ScrollPress → *service worker* → console

## Suggesting features

Check the [roadmap](README.md#️-roadmap) first. Feature requests that fit the "sharp, local, zero-bloat" spirit of ScrollPress go to the top of the pile.

## Adding a translation

The whole interface lives in `_locales/`:

1. Copy `_locales/en/messages.json` to `_locales/<your-language>/messages.json`
2. Translate the `message` values (keep the `$1`…`$9` placeholders and the keys untouched)
3. Load the extension and switch your browser language to test
4. Open a pull request

Persian (`fa`) is built-in and shows how a right-to-left language is handled.

## Code guidelines

- **Vanilla JavaScript only.** No frameworks, no bundler, no build step — the whole point is that the engine stays readable in one sitting.
- One file, one responsibility: `background.js` (capture session & debugger), `content.js` (selection UI & scanning driver), `offscreen.js` (stitching & PDF writer).
- Match the existing style: small helpers, `async/await`, comments where the trick is non-obvious.
- All user-facing strings must come from `_locales` — never hardcode UI text in the JS files.
- Keep permissions minimal: adding a permission needs a justification in the PR description.

## Pull requests

Small, focused PRs get reviewed fastest. Describe *what* changed and *why*, and mention the issue number if one exists.

## License note

By contributing you agree your contribution is merged under the project's [source-available license](LICENSE).
