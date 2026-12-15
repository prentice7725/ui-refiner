# UI Refiner

English | [한국어](README_KO.md) | [日本語](README_JA.md)

UI Refiner includes 14 web design themes built from measurements of 2,326 Korean and Japanese sites. Use them to build pages with Codex or Claude Code, or review an existing page from the CLI.

## How the themes are built

**1. Eight page types.** The 2,326 sites fall into eight types by overall impression. Each diagram shows a type's measured average: ground, photographs, type size, and density.

![Schematics of the eight page types with the number of measured sites in each](docs/assets/archetypes.jpg)

**2. Six trade families.** Trades are grouped by what a visitor comes to do.

| Family | Trades | Korea | Japan |
|---|---|---|---|
| place | inns, tourism, restaurants, weddings | 143 | 156 |
| care | clinics, hospitals, care, salons, fitness | 175 | 259 |
| public | government, associations, universities, media, finance | 202 | 179 |
| shop | e-commerce, fashion, cosmetics, food | 199 | 165 |
| business | makers, logistics, software, builders, tax, hiring | 235 | 249 |
| creative | design, games, architecture, photo, illustration | 130 | 234 |

**3. Fourteen themes.** Each theme is a finished design for a page type common to one family in one country, with sizes, colors, and layouts taken from those sites. The count next to a theme is how many sites of that type appear in that family and country: for example, `business-white` rests on 50 of the 235 Korean business sites. The country label shows only where the theme was measured, not where you can use it: a Korean clinic can use a theme measured in Japan, and `theme starter --lang` adapts the typography to the page's language.

<!-- theme-grid:start (node scripts/build-theme-grid.mjs) -->
<table>
<tr>
<td align="center" valign="top" width="33%">
<a href="skills/ui-refiner-agent/reference/themes/place-photo-quiet/theme.md"><img src="docs/assets/themes/place-photo-quiet.jpg" alt="First screen of the place-photo-quiet sample page" width="100%"></a><br>
<b><a href="skills/ui-refiner-agent/reference/themes/place-photo-quiet/theme.md">place-photo-quiet</a></b><br>
<sub>photo-led · 65 Japanese sites</sub>
</td>
<td align="center" valign="top" width="33%">
<a href="skills/ui-refiner-agent/reference/themes/place-photo-view/theme.md"><img src="docs/assets/themes/place-photo-view.jpg" alt="First screen of the place-photo-view sample page" width="100%"></a><br>
<b><a href="skills/ui-refiner-agent/reference/themes/place-photo-view/theme.md">place-photo-view</a></b><br>
<sub>photo-led · 43 Korean sites</sub>
</td>
<td align="center" valign="top" width="33%">
<a href="skills/ui-refiner-agent/reference/themes/care-white/theme.md"><img src="docs/assets/themes/care-white.jpg" alt="First screen of the care-white sample page" width="100%"></a><br>
<b><a href="skills/ui-refiner-agent/reference/themes/care-white/theme.md">care-white</a></b><br>
<sub>white quiet · 38 Korean sites</sub>
</td>
</tr>
<tr>
<td align="center" valign="top" width="33%">
<a href="skills/ui-refiner-agent/reference/themes/care-corporate/theme.md"><img src="docs/assets/themes/care-corporate.jpg" alt="First screen of the care-corporate sample page" width="100%"></a><br>
<b><a href="skills/ui-refiner-agent/reference/themes/care-corporate/theme.md">care-corporate</a></b><br>
<sub>standard corporate · 68 Japanese sites</sub>
</td>
<td align="center" valign="top" width="33%">
<a href="skills/ui-refiner-agent/reference/themes/business-dark/theme.md"><img src="docs/assets/themes/business-dark.jpg" alt="First screen of the business-dark sample page" width="100%"></a><br>
<b><a href="skills/ui-refiner-agent/reference/themes/business-dark/theme.md">business-dark</a></b><br>
<sub>dark cinematic · 35 Korean sites</sub>
</td>
<td align="center" valign="top" width="33%">
<a href="skills/ui-refiner-agent/reference/themes/business-white/theme.md"><img src="docs/assets/themes/business-white.jpg" alt="First screen of the business-white sample page" width="100%"></a><br>
<b><a href="skills/ui-refiner-agent/reference/themes/business-white/theme.md">business-white</a></b><br>
<sub>white quiet · 50 Korean sites</sub>
</td>
</tr>
<tr>
<td align="center" valign="top" width="33%">
<a href="skills/ui-refiner-agent/reference/themes/business-corporate-quickbar/theme.md"><img src="docs/assets/themes/business-corporate-quickbar.jpg" alt="First screen of the business-corporate-quickbar sample page" width="100%"></a><br>
<b><a href="skills/ui-refiner-agent/reference/themes/business-corporate-quickbar/theme.md">business-corporate-quickbar</a></b><br>
<sub>standard corporate · 41 Korean sites</sub>
</td>
<td align="center" valign="top" width="33%">
<a href="skills/ui-refiner-agent/reference/themes/business-corporate-message/theme.md"><img src="docs/assets/themes/business-corporate-message.jpg" alt="First screen of the business-corporate-message sample page" width="100%"></a><br>
<b><a href="skills/ui-refiner-agent/reference/themes/business-corporate-message/theme.md">business-corporate-message</a></b><br>
<sub>standard corporate · 52 Japanese sites</sub>
</td>
<td align="center" valign="top" width="33%">
<a href="skills/ui-refiner-agent/reference/themes/public-portal-search/theme.md"><img src="docs/assets/themes/public-portal-search.jpg" alt="First screen of the public-portal-search sample page" width="100%"></a><br>
<b><a href="skills/ui-refiner-agent/reference/themes/public-portal-search/theme.md">public-portal-search</a></b><br>
<sub>dense portal · 61 Korean sites</sub>
</td>
</tr>
<tr>
<td align="center" valign="top" width="33%">
<a href="skills/ui-refiner-agent/reference/themes/public-portal-purpose/theme.md"><img src="docs/assets/themes/public-portal-purpose.jpg" alt="First screen of the public-portal-purpose sample page" width="100%"></a><br>
<b><a href="skills/ui-refiner-agent/reference/themes/public-portal-purpose/theme.md">public-portal-purpose</a></b><br>
<sub>dense portal · 64 Japanese sites</sub>
</td>
<td align="center" valign="top" width="33%">
<a href="skills/ui-refiner-agent/reference/themes/shop-portal-grid/theme.md"><img src="docs/assets/themes/shop-portal-grid.jpg" alt="First screen of the shop-portal-grid sample page" width="100%"></a><br>
<b><a href="skills/ui-refiner-agent/reference/themes/shop-portal-grid/theme.md">shop-portal-grid</a></b><br>
<sub>dense portal · 60 Korean sites</sub>
</td>
<td align="center" valign="top" width="33%">
<a href="skills/ui-refiner-agent/reference/themes/shop-portal-story/theme.md"><img src="docs/assets/themes/shop-portal-story.jpg" alt="First screen of the shop-portal-story sample page" width="100%"></a><br>
<b><a href="skills/ui-refiner-agent/reference/themes/shop-portal-story/theme.md">shop-portal-story</a></b><br>
<sub>dense portal · 57 Japanese sites</sub>
</td>
</tr>
<tr>
<td align="center" valign="top" width="33%">
<a href="skills/ui-refiner-agent/reference/themes/creative-dark/theme.md"><img src="docs/assets/themes/creative-dark.jpg" alt="First screen of the creative-dark sample page" width="100%"></a><br>
<b><a href="skills/ui-refiner-agent/reference/themes/creative-dark/theme.md">creative-dark</a></b><br>
<sub>dark cinematic · 34 Korean sites</sub>
</td>
<td align="center" valign="top" width="33%">
<a href="skills/ui-refiner-agent/reference/themes/creative-bigtype/theme.md"><img src="docs/assets/themes/creative-bigtype.jpg" alt="First screen of the creative-bigtype sample page" width="100%"></a><br>
<b><a href="skills/ui-refiner-agent/reference/themes/creative-bigtype/theme.md">creative-bigtype</a></b><br>
<sub>big type · 36 Japanese sites</sub>
</td>
<td width="33%"></td>
</tr>
</table>
<!-- theme-grid:end -->

[Theme gallery](skills/ui-refiner-agent/reference/themes/GALLERY.md) · [Measurement method and catalog](skills/ui-refiner-agent/reference/themes/README.md)

**4. One family in all eight types.** Any family can be drawn in any type. Here, the Korean business family is drawn eight ways for one fictional manufacturer. Three of the eight types have a theme: dark cinematic, white quiet, and standard corporate. The other five exist only as demonstration samples built from the measured values of their type and are not offered as themes. The counts show how common each combination is: among Korean business sites, 50 are white quiet and 15 are bold colour.

![One fictional Korean maker drawn in all eight page types](docs/assets/archetype-demo-kr-business.jpg)

[Demonstration pages and counts](docs/archetype-demo/README.md)

## Quick start

Requires Node.js 22.18 or later, npm, and Git. To use UI Refiner with an existing app, run these commands from the app root.

```sh
git clone https://github.com/prentice7725/ui-refiner tools/ui-refiner
cd tools/ui-refiner
npm ci
npx playwright install chromium
node bin/ui-refiner.mjs doctor
node bin/ui-refiner.mjs scan examples/ai-slop-landing.html --lang en
```

Open `ui-refiner-scan/DESIGN_REVIEW.md` after the sample scan; desktop and mobile screenshots are saved alongside it. Replace the example path with a URL or local HTML file to scan your own page. Rescanning the same page into the same output folder adds a before-and-after comparison.

`doctor` checks Node, Chromium, the data files the commands read and the vendored code, and lists everything to fix at once. From 1.0, the commands, flags, exit codes and JSON fields listed in [Compatibility](docs/COMPATIBILITY.md) stay the same in every 1.x release.

## Connect an agent

From the `tools/ui-refiner` directory above, run the command for your host. CLI-only users can skip this step.

| Host | Install | Use in your app project |
|---|---|---|
| Codex | `node scripts/install-agent-skill.mjs ../.. --host codex` | Open a new chat and ask, “Review the design of landing.html” |
| Claude Code | `node scripts/install-agent-skill.mjs ../.. --host claude` | Review with `/ui-review landing.html` or refine with `/ui-refine landing.html` |

Run the installer again to check the installed version and file differences. Pass `--update` to apply available updates; locally modified files are flagged for review.

<details>
<summary>Install as a Claude Code plugin</summary>

Run these commands in Claude Code, then run `npm ci` and `npx playwright install chromium` in the plugin folder.

```text
/plugin marketplace add prentice7725/ui-refiner
/plugin install ui-refiner@ui-refiner
```

</details>

## What you can do

- **Review a page.** `scan` explains each detected design signal and suggests how to fix it. The 0–100 score measures the strength of detected patterns, while quality issues such as text contrast are reported separately. Reports support English, Korean, and Japanese via `--lang en`, `ko`, or `ja`.
- **Refine an existing design.** For smaller edits, the agent keeps the existing structure. For a full redesign, it starts a Korean or Japanese trade page from the matching theme; other pages—or anyone asking for options—get three directions to choose from. Use `keep check` to verify that links, forms, and figures survived the edits, and that the client's logo and the call, booking, or purchase buttons on the first screen did too (brand colors, typefaces, headings, and photographs that changed are listed for review), `stress` to test the layout against longer labels and larger numbers, `responsive` to find the exact widths between 320 and 1920px where the page scrolls sideways or text collides, and `tasks check` to confirm visitors can still find the hours, call, book, or find the address as they could on the original. `evaluate` runs all of these at once and reports six axes side by side (AI look, visual craft, brand, distinctiveness, usability, function), each with its own status and no combined score.
- **Remember decisions per project.** `.ui-refiner/` in the project keeps the original's logo, colour and typefaces as `keep record` measured them, the themes and looks the person approved or turned down for this client with their own words, and a short history. `ui-refiner memory show` prints it at the start of a session; `theme recommend`, `theme starter` and `directions deal` follow it.
- **Build a new page.** The 14 themes draw on measurements from 2,326 Korean and Japanese sites. Open the gallery in a browser from your local checkout to filter samples by trade and photo availability. For a client that already has a site, `ui-refiner theme recommend <page>` reads its trade from its words (learned from the measured sites' text) and compares its photographs, text and menu with each theme's measured sites: it recommends up to three themes with the reasons and says why each other theme does not fit. `ui-refiner theme starter <theme> --brand "#rrggbb"` copies a theme into your project with your brand color applied, lists the photographs it needs, and flags any contrast the color breaks. Passing `--lang` adapts the typography to Korean or Japanese, and three themes (`care-white`, `place-photo-quiet`, `business-white`) include an optional `--variant statement` for clients who want to stand out. `ui-refiner similarity` then checks that the finished page is more than the theme's sample with new words, and that pages for different clients do not converge on one look, by placing them among the 2,326 measured sites; it writes a side-by-side sheet of first screens.

In a three-page pilot, the three-direction workflow achieved the best mean rank for individual pages, though the resulting pages were judged similar as a set. A single model judged the designs. [Pilot results](docs/refine-pilot-2026-11-15-local/results-five-arms.json)

[Full guide and project QA setup](docs/GUIDE.md) · [Changelog](CHANGELOG.md) · [MIT](LICENSE) · [Third-party notices](licenses/THIRD_PARTY.md)
