# Privacy Policy

ScrollPress takes your privacy literally: **it collects nothing**.

Last updated: December 2026

## What ScrollPress does with data

- **Nothing leaves your browser.** ScrollPress makes no network requests of its own — no analytics, no telemetry, no crash reporting, no accounts, no servers.
- Screenshots of the page you capture are processed entirely in your browser (in an offscreen document) and written to a temporary file in the browser's private storage, which is then saved to your Downloads folder as a PDF.
- Your capture settings (quality, page format, scroll speed) are stored locally via `chrome.storage.local` and never leave your device.

## Why each permission exists

| Permission | Why it is needed |
| --- | --- |
| `activeTab` + `scripting` | To inject the selection overlay into the page you asked to capture — only on demand, only on that tab. |
| `debugger` | To take screenshots at a higher pixel density than your screen via the Chrome DevTools Protocol. This is what makes the output razor-sharp. It is attached only during a capture and detached immediately after. |
| `downloads` | To save the finished PDF into your Downloads folder. |
| `storage` | To remember your capture options between sessions. |
| `offscreen` | To stitch screenshots and assemble the PDF in a hidden document, keeping memory low. |

## What ScrollPress does NOT do

- No collection of browsing history, URLs, or page content
- No tracking pixels, fingerprints or cookies
- No third-party libraries that phone home — there are no third-party libraries at all
- No automatic updates outside the project's releases

If you capture a page, the PDF contains what that page showed you. What you do with it is between you, the page, and your conscience.

## Contact

Questions about this policy? Open an issue at https://github.com/SilentsDeveloper/ScrollPress/issues.
