---
name: 🐛 Bug report
about: Something captured incorrectly, crashed or looked wrong
labels: ["bug"]
title: "[Bug] "
body:
  - type: textarea
    id: describe
    attributes:
      label: What happened?
      description: A clear description of the bug. If you can, attach a screenshot of the page and of the broken PDF output.
      placeholder: I pressed Enter, the scan reached 60% and then...
    validations:
      required: true
  - type: input
    id: url
    attributes:
      label: Page URL (if public)
      placeholder: https://example.com/article
  - type: textarea
    id: settings
    attributes:
      label: Capture settings used
      placeholder: Quality: Auto · Format: one long page · Speed: slow · Hide fixed: on
    validations:
      required: true
  - type: input
    id: chrome
    attributes:
      label: Browser and version
      placeholder: Chrome 131, Windows 11
    validations:
      required: true
  - type: textarea
    id: console
    attributes:
      label: Console output (optional)
      description: "chrome://extensions → ScrollPress → 'service worker' → Console. Paste any red errors."
      render: shell
