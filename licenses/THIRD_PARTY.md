# Third-party notices

UI Refiner vendors the parts of two MIT-licensed projects that its CLI uses:

* **suta** — Copyright © 2026 Guksu. https://github.com/Guksu/suta, MIT, pinned source commit `412bd62e479ce249ef25ca31bc015cfb308aff10`. Original license preserved at [vendor/suta/LICENSE](../vendor/suta/LICENSE). Vendored here: only the static audit engine `scan --source` runs — `skills/suta/scripts/audit.mjs`, `auditAll.ts`, and the motion-audit and layout-audit assets. The rest of the suta skill (its design documents and 57 pattern documents) is not included. File list and hashes: [vendor/UPSTREAM.json](../vendor/UPSTREAM.json).
* **lintapple** — Copyright © 2026 Gavin Holtzapple. https://github.com/gholtzap/lintapple, MIT, pinned source commit `90ddc736af6f2712903d53dd9a463445e109f586`. Only the browser audit runtime under `src/` and `ui-policy.json` are vendored, with local changes in [vendor/patches](../vendor/patches/); the lintapple CLI is not included. Original license at [vendor/lintapple/LICENSE](../vendor/lintapple/LICENSE).
* **axe-core** — Deque Systems, MPL-2.0, installed as npm dependency for accessibility inspection.
* **Playwright** — Microsoft, Apache-2.0, installed as npm dependency for Chromium automation.

The copied upstream source remains credited. Any future source edits must preserve those notices. We do not vendor npm binaries, Chromium, upstream demo images or bundled fonts.

* **pngjs 7.0.0** — Luke Page and original contributors, MIT, exact npm dependency for PNG decoding/encoding (Node >=14.19.0). Repository: https://github.com/pngjs/pngjs. Original notices: [licenses/pngjs.LICENSE](pngjs.LICENSE).

