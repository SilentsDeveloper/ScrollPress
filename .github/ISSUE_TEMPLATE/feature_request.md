---
name: ✨ Feature request
about: Suggest an idea for ScrollPress
labels: ["enhancement"]
title: "[Feature] "
body:
  - type: textarea
    id: problem
    attributes:
      label: What problem would this solve?
      description: Tell us what you were trying to do when you wished this feature existed.
      placeholder: I wanted to capture ... but ScrollPress only ...
    validations:
      required: true
  - type: textarea
    id: solution
    attributes:
      label: What do you propose?
      placeholder: A "capture selection" mode that ...
    validations:
      required: true
  - type: checkboxes
    id: spirit
    attributes:
      label: Does it fit ScrollPress's spirit?
      options:
        - label: "It stays local (no servers, no accounts) and doesn't add bloat"
          required: false
