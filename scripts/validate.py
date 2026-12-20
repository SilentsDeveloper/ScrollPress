#!/usr/bin/env python3
"""CI validation for ScrollPress.

Checks:
  1. JavaScript syntax of all extension scripts
  2. manifest.json validity (Manifest V3, version, locale wiring)
  3. locale key parity between _locales/en and _locales/fa
  4. every i18n key referenced in code exists in the messages files
  5. no hardcoded UI literals left in the JS sources

Run from the repository root:  python3 scripts/validate.py
"""
import json
import os
import re
import subprocess
import sys

JS_FILES = ("background.js", "content.js", "offscreen.js")
fail = False


def check(label, ok, detail=""):
    global fail
    print(f"[{'PASS' if ok else 'FAIL'}] {label}" + (f" — {detail}" if detail else ""))
    if not ok:
        fail = True


# 1. JS syntax
for f in JS_FILES:
    r = subprocess.run(["node", "--check", f], capture_output=True, text=True)
    check(f"node --check {f}", r.returncode == 0, r.stderr.strip() if r.returncode else "")

# 2. manifest
man = json.load(open("manifest.json", encoding="utf-8"))
check("manifest_version is 3", man.get("manifest_version") == 3)
check("version is present", bool(man.get("version")), man.get("version", ""))
check("default_locale is set", man.get("default_locale") == "en")
check("icons referenced", all(os.path.exists(p) for p in man["icons"].values()),
      ", ".join(man["icons"].values()))

# 3. locale parity
en = json.load(open("_locales/en/messages.json", encoding="utf-8"))
fa = json.load(open("_locales/fa/messages.json", encoding="utf-8"))
check("en/fa locale key parity", set(en) == set(fa),
      f"en-only: {sorted(set(en) - set(fa))} fa-only: {sorted(set(fa) - set(en))}" if set(en) != set(fa)
      else f"{len(en)} keys")

# 4. referenced keys exist
used = set()
for f in JS_FILES:
    src = open(f, encoding="utf-8").read()
    used |= set(re.findall(r"\bt(?:r)?\('([A-Za-z0-9_]+)'\)", src))
used -= {"@@bidi_dir"}  # built-in pseudo-message
check("all referenced i18n keys exist", used <= set(en),
      f"missing: {sorted(used - set(en))}" if used - set(en) else f"{len(used)} keys")

# manifest __MSG__ tokens resolve
tokens = set(re.findall(r'__MSG_([A-Za-z0-9_]+)__', open("manifest.json", encoding="utf-8").read()))
check("manifest __MSG__ tokens resolve", tokens <= set(en),
      f"missing: {sorted(tokens - set(en))}" if tokens - set(en) else f"{len(tokens)} tokens")

# 5. no hardcoded UI literals (multi-letter non-ASCII words) in code
for f in JS_FILES:
    src = open(f, encoding="utf-8").read()
    words = re.findall(r"[\u0600-\u06FF]{2,}", src)
    words = [w for w in words if not set(w) <= set("۰۱۲۳۴۵۶۷۸۹")]
    check(f"{f}: no hardcoded UI literals", not words, str(words[:5]) if words else "")

print()
print("VALIDATION FAILED" if fail else "ALL CHECKS PASSED")
sys.exit(1 if fail else 0)
