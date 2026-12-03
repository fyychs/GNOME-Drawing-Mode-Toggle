# 0004: The zip ships the extension's JavaScript readable

- **Status:** accepted, 2026-12-02
- **Context:** S32 wants nothing in a build that can be read out as code, and `check-package.py` reports the extension's scripts as readable. GNOME Shell loads an extension's JavaScript as it is, and the extensions.gnome.org review guidelines require code that is readable and reviewable: JavaScript must not be minified or obfuscated (gjs.guide, "Review Guidelines"). The source is public anyway, under the MIT license, in the public repository.
- **Decision:** We will ship the JavaScript as written. The release run checks the zip with `check-package.py --allow '*.js'` and states the reason with each upload. Nothing else is allowed: the zip holds no tests (the smoke test's helper extension is never packed), no source maps, no development files, no keys.
- **Consequences:** The departure from S32 is limited to the extension's own scripts. Whether people get the extension through extensions.gnome.org or the Drive folder does not change it.
