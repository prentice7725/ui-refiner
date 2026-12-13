# Themes

A theme is a finished design measured from real human-made sites: one archetype of one purpose family, measured in Korea or in Japan. Where it was measured is its source, not a limit on its use: a theme serves a client of its family in either language. It gives a page its ground, type, colour, shapes, section skeleton and the trade's own components, so the page reads as a real site of its kind rather than a model's habit.

## Where the themes come from

2326 human-made Korean and Japanese sites (78 trade × country groups, November 2026; 484 added in a second collection for the thin creative, shop and place groups, and 81 Japanese design, photo and architecture studios in a third) were measured from their stored scans and desktop screenshots and grouped into eight impression archetypes: short & small, dark cinematic, white quiet, dense portal, photo-led, big type, standard corporate, bold colour. Trades were then grouped by what a visitor comes to do: place (stay, eat, see), care (book and visit), public (look up and apply), shop (choose and buy), business (trust a company), creative (show work: design, game, architecture, photo and video, illustration). A theme is a common archetype of one family in one country, with its values taken from that group's measurements (`theme.md`, "Measured basis").

Measured sites per country, family and archetype (`data/archetypes/counts.json`; the measured values of a cell are in `data/archetypes/spec-<country>-<family>-<archetype index>.json` for the cells that were specified; `data/archetypes/README.md` explains how the scripts in `scripts/archetypes/` rebuild them):

| | short & small | dark cinematic | white quiet | dense portal | photo-led | big type | standard corporate | bold colour | all |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| KR place | 17 | 18 | 14 | 18 | 43 | 11 | 15 | 7 | 143 |
| KR care | 41 | 18 | 38 | 22 | 1 | 18 | 29 | 8 | 175 |
| KR public | 24 | 7 | 28 | 61 | 13 | 5 | 42 | 22 | 202 |
| KR shop | 21 | 6 | 33 | 60 | 27 | 11 | 31 | 10 | 199 |
| KR business | 31 | 35 | 50 | 22 | 26 | 15 | 41 | 15 | 235 |
| KR creative | 21 | 34 | 17 | 15 | 17 | 8 | 7 | 11 | 130 |
| JP place | 11 | 14 | 9 | 9 | 65 | 15 | 18 | 15 | 156 |
| JP care | 52 | 5 | 29 | 32 | 15 | 43 | 68 | 15 | 259 |
| JP public | 16 | 3 | 17 | 64 | 23 | 11 | 31 | 14 | 179 |
| JP shop | 10 | 4 | 18 | 57 | 23 | 19 | 27 | 7 | 165 |
| JP business | 27 | 12 | 38 | 42 | 29 | 23 | 52 | 26 | 249 |
| JP creative | 18 | 21 | 30 | 35 | 35 | 36 | 38 | 21 | 234 |

Ten themes take the most common archetype of their cell. `care-white` (38 sites, after short & small with 41) and `creative-bigtype` (36, after standard corporate with 38) take the runner-up, and `business-dark` (35, after white quiet with 50 and standard corporate with 41) and `business-corporate-quickbar` (41) are second and third themes for Korean business. The reasons:

- `care-white`: the 41 short & small Korean care sites are pages with little on them (median 2.2 screens, largest type 20px, a claim on the first screen on 22%), not a design to follow; the white-quiet ones run 7.2 screens with a 50px headline and a claim on 71%.
- `creative-bigtype`: the Japanese creative family has no clear leader (standard corporate 38, big type 36, dense portal and photo-led 35 of 234). Standard corporate is mostly studios whose sites read as companies, which `business-corporate-message` already serves; among the design and photo studios, the clients this theme serves, big type leads (28 to 22).
- `business-dark`: 69% of the 172 dark-cinematic sites are Korean, so it is the most Korean-looking business theme, but it needs the client's own photographs (see "Choosing a theme"); `business-white`, the most common archetype, is the one for clients without them.
- `business-corporate-quickbar`: logistics, makers and builders lean to standard corporate and photo-led, not white quiet (of 47 measured Korean logistics sites, 11 and 12 against 7). On a logistics page with no photographs of its own, a blind comparison (21 November 2026) read `business-white` as a software template and a blue, photograph-led corporate page as the real thing.

Every family can be drawn in every archetype; `docs/archetype-demo/README.md` in the repository shows the Korean business family in all eight with demonstration samples, which are not themes.

| Theme | Measured in · family · archetype | Measured sites |
|---|---|---|
| `place-photo-quiet` | JP · place (inn, tourism, restaurant, wedding) · photo-led | 65 |
| `care-white` | KR · care (dental, dermatology, Korean medicine, hospital) · white quiet | 38 |
| `business-dark` | KR · business (maker, logistics, software) · dark cinematic | 35 |
| `business-white` | KR · business (software, B2B service, tax, hiring) · white quiet; the business theme without photographs | 50 |
| `business-corporate-quickbar` | KR · business (logistics, maker, builder) · standard corporate | 41 |
| `care-corporate` | JP · care (dental, dermatology, day service, fitness, salon) · standard corporate | 68 |
| `place-photo-view` | KR · place (pension, resort, restaurant, tourism, wedding) · photo-led | 43 |
| `business-corporate-message` | JP · business (maker, software, regional firm, builder) · standard corporate | 52 |
| `public-portal-search` | KR · public (media, government, culture, finance, associations) · dense portal | 61 |
| `public-portal-purpose` | JP · public (finance, media, government, associations, universities) · dense portal | 64 |
| `shop-portal-grid` | KR · shop (e-commerce, fashion, farm, cosmetics, food) · dense portal | 60 |
| `shop-portal-story` | JP · shop (e-commerce, food, cosmetics, fashion) · dense portal | 57 |
| `creative-dark` | KR · creative (design, game, photo, architecture, illustration) · dark cinematic | 34 |
| `creative-bigtype` | JP · creative (design, photo and video, architecture studios) · big type | 36 |

Korea and Japan differ in which archetype is common (Korean care sites go white and short, Japanese ones standard corporate with big type), which is why each theme records where it was measured. That says where the design comes from, not where it may be used. A Korean clinic can take the care theme measured in Japan, and a Japanese maker the dark theme measured in Korea. `ui-refiner theme starter <theme> --lang ko|ja` moves the theme's faces, line height and line breaking to the page's language; the menu words and trade components in `theme.md` stay the measured language's, so keep their structure and use the client's words.

Browse the [desktop and mobile screenshots](GALLERY.md) on GitHub. For interactive filters and sample pages, open `index.html` from this folder in a local browser.

## Choosing a theme

For a client with a page, `ui-refiner theme recommend <page>` makes the first reading of the steps below from measurements: the family and trade from the page's words, and the page's photographs, text and menu items against the measured sites of each theme. Confirm what it says against the client's content.

1. The purpose family of the client's trade. Every theme of that family is a candidate, whichever country it was measured in; the count table above shows how common each look is in the client's own country, which matters when the client wants to look like its neighbours and not when it wants to stand apart.
2. The archetype must suit the client's material:
   - **Photo-led and dark cinematic need the client's own photographs or video**, or credited stand-ins of the same kind of place, for the hero and most sections. Applied to a logistics page with no photographs, the dark theme read as a dark text template (20 November 2026). Without strong photographs, pick the white-quiet or standard-corporate theme of the same family instead.
   - `business-corporate-quickbar` opens on a full-width photograph too: a logistics firm or maker without photographs of its own gets credited stand-ins of its kind of work; with neither, `business-white`.
   - White quiet works with few photographs (the measured sites use 3–4).
3. A real brand (logo, documented colours or typeface) keeps its colour and face; the theme gives the rest. `ui-refiner theme starter <theme> --brand "#rrggbb" --face "<typeface>"` writes them onto the theme's tokens in `brand.css` and lists where the colour breaks contrast on the theme's sample.
4. A client with no logo file gets its name as a wordmark in the theme's face, with no symbol. The marks in the samples (the chip beside the name in `business-white` and `business-corporate-quickbar`, the drawn emblem in `public-portal-purpose`) are stand-ins for the sample, so take them out of the client's page.
5. A client who wants to look unlike its neighbours gets the theme's stand-out variant where one exists (`care-white`, `place-photo-quiet`, `business-white`; see "Stand-out variants" below). The theme stays the default.

### Between themes of one family

Where a family has more than one theme, the client's content decides, never the country a theme was measured in. Each line names what tips the choice. It is read from what each theme's skeleton puts first, not measured, so check that the client really has that content.

- **place.** `place-photo-view` when the place is booked for where it is and what the rooms are: it opens on the view, then offers, rooms, facilities and a gallery. `place-photo-quiet` when the stay itself is the offer: the bath, the meal and the plans each get a section, under serif headings. A pension, glamping site or wedding venue chosen from its photographs takes view; an inn or restaurant known for its kitchen or its bath takes quiet.
- **care.** `care-white` when people come for a treatment and a doctor: the hours strip first, then treatments, the doctor, the first visit. `care-corporate` when people come to a place and its staff over time: a photograph of people, news, about, services, a day there, recruiting. A clinic with named treatments and one or two doctors takes white; a day service, a care home, a gym, or a clinic that posts news and hires takes corporate.
- **public.** `public-portal-search` when visitors arrive knowing the name of what they want (a programme, a notice, a form): search, quick links, programmes. `public-portal-purpose` when they arrive with a situation and no name for it ("I moved", "I need a loan"): important notices, then find by purpose, online services, rates.
- **shop.** `shop-portal-grid` when people compare and buy: a category bar, product grids with prices and discounts, reviews, the delivery promise. `shop-portal-story` when the maker is the reason to buy: recommended content, products by category, gifts, the maker's story. Many products from many producers takes grid; one maker's own goods takes story.
- **business.** Material first: with no photographs of the work, `business-white`, which needs a product, a process or a result to show in place of a picture. With photographs: `business-corporate-quickbar` when customers come to do something (track a parcel, ask for a quote, find a site), `business-corporate-message` when the page is read by partners and applicants (news, the company's message, technology, recruiting), and `business-dark` when scale is the message and the photographs or video are strong enough to carry dark full-width sections.
- **creative.** `creative-dark` when the work is the page: a statement, then project after project, large, on black. `creative-bigtype` when the studio also has to explain itself: service, about, client voices and recruiting on a long white page.

When two still fit, the count table shows which look is more common in the client's country. Say in the report which theme was chosen and the content that decided it.

## Stand-out variants

A theme is the common look of its trade: it reads as real and is easy to ship, and it is also what the neighbours have. Three themes carry an optional `statement.css` measured on the most distinctive quarter of their family, the sites farthest from the family mean on the 23 archetype features, against the other three quarters. Link it after `theme.css`; see it in the sample with `sample.html?variant=statement`; `ui-refiner theme starter <theme> --variant statement` copies it.

| Theme | What the variant takes from the distinctive quarter | Remember (of 12) | Owner picks | Ship | More typical |
|---|---|---|---|---|---|
| care-white | serif display at 78px, photographs to the window edge | 12 | 11 | 3 | theme 12 |
| place-photo-quiet | larger, lighter Mincho claim; one section on the night ground | 12 | 11 | 11 | theme 9 |
| business-white | full-width photograph, dark closing band, wider product screen | 12 | 9 | 7 | theme 6, even 3 |

Blind tests on the sample pages, 26 November 2026: Claude and Codex judges, each version shown as X and as Y. Each theme's `theme.md` has its measured values under "Stand-out variant".

Two rules came out of the first round, where two of the three variants lost the owner's pick:

- **Keep the trade's core content on the first screen, as large as in the theme or larger**: the photograph of the inn, the product screen of the software, the clinic's hours and booking. Variants that shrank the bath photograph under a claim or pushed the product screen below the fold were called a moody dark template and a generic SaaS template (owners 0 and 6 of 12).
- **Put the measured difference on type, on one section's ground and on photograph size**, not on the page structure. Distance from the mean alone can land on another stock look.

A variant for another theme follows the same steps: rank the family's sites by distance from the mean (`data/archetypes/features.jsonl`), look at the top quarter's screenshots and drop pop-ups and broken captures, compare the quarter with the rest, apply only the differences that keep the core content, and test it blind against the theme before adding it.

## Applying a theme to a client's content

These held on twelve real pages (an inn, a dental clinic, a logistics company; a Korean veterinary association, a Japanese chamber of commerce, a Tokyo renovation firm, a Saitama day service; then a hanok stay, a ginseng shop, a bamboo-craft shop, a product-photo studio and an architecture firm), all of which kept every link, form, field and figure (`keep check`) and passed `stress`:

### First: what is the client's own

A theme keeps a client's content and loses its character quietly. On nine real pages checked on 24 November 2026 (three passes by two independent judges), the themed page kept how the client groups what it offers (8 of 8 such traits) and most of its content, and weakened nearly every visual device of the client's own (none of 8 kept) and what the page led with (none of 3). A chamber of commerce lost its chalkboard hero and its membership-first opening, an association its coloured shortcut tiles, a bamboo shop its opening photograph of food served in bamboo, replaced by a grove. Almost nothing was removed outright: it was flattened into the theme's standard block. So, on every page that had a site before:

1. **Before applying the theme, write `ui-refiner-traits.json` next to the page.** From the original's screenshots, list up to six things that are this business's own: what a regular customer would miss, and a competitor's page would not have. Not the name, logo, address or phone number, and not what every site of the trade has. Fewer is fine; do not pad the list. Each entry has `trait` (one concrete sentence), `where`, `kind` (content, order, grouping, photography, visual or voice) and `weight` 1–3, where 3 means the page would not be this business's without it. Answer three questions every time, and list the answer when it is the client's own: what does the first photograph show, what does the page lead with, and which one device does it repeat or stage?
2. **Apply the theme around the list: keep what each trait is, redraw how it looks.** A trait is an idea (shortcuts as coloured tiles, topics on a board over the city photograph, stories staggered left and right), not its present pixels. Carried over as it stands, it sits on the themed page like a leftover.
   - The hero keeps the client's subject: the photograph the original opened on, or another of the same subject, even where the theme's sample opens on something more typical of the trade.
   - What the original led with stays within the first two screens, built from the theme's components.
   - A weight-3 device is redrawn in the theme's colours, type, spacing and shapes as one component, not dropped and not pasted in. Seven unrelated tile colours become one family taken from the brand colour; a board over the hero keeps its place and loses its wooden frame; offset blocks take the theme's palette. One such exception to the theme's rules a page is expected; say in the report which rule it bends.
   - Traits of weight 1 or 2 keep their content and place and take the theme's form.
   - **The first screen still has one lead.** At most one kept device sits on the hero photograph, and at least half of the photograph stays clear. When the original had two things there (a membership panel and a topics board), the heavier keeps its place and the other becomes the first band under the hero, still above the fold's next screen. Look at the first-screen screenshot and name the one thing the eye lands on; if you name two, move one.
   - **An urgent notice outranks every trait**: a breach, a closure or a recall goes in the theme's alert position, never inside a kept device.
   - **What is not on the list gets tidied as usual.** Keeping traits is not keeping the page: the same items repeated in several lists, dated gradients and leftover blocks are cleaned up as on any redesign.
   - **A wall of banners is put in order, not replaced by text.** Keep every link (`keep check` holds you to it) and sort the banners under two or three headings in the client's own words, in cells of one size. A banner that carries a trait, or lettering or a drawing of its own (a campaign mark, a playful title, a photograph with its label set in it), stays an image, shown whole and never cropped to fit the cell. Only a banner that is nothing but a name on a plain ground may become a text link in the theme's type.
   - Emphasis the client set (a red menu item, a mark of standing) stays emphasised.
3. **After building, check each trait.** Give a subagent that has not seen the original only the finished page's screenshots and the list, and have it mark each trait kept, weakened (partly there, pushed down, or flattened into a standard block) or lost, with what it saw. Without subagents, do it yourself from the screenshots, one trait at a time. Repair every weight-3 trait that is not kept and check again.
4. **Put the list and its verdicts in the report.**

Tested on three of those pages on 25 November 2026 (an association, a chamber of commerce and the bamboo shop; one run with these steps and one without, judged against the earlier trait lists): without the steps 47–64% of the weighted traits survived, the same as before; with them 86–100%, and the clients' visual devices went from none of 8 kept to 6 of 8. `keep check` and `stress` passed either way and the scan score stayed at 5 or below. The steps cost about a quarter more per page. Design quality was judged afterwards and split. Blind designers would ship the page built without the steps in 10 of 12 comparisons, scoring it higher on cohesion (7.3–8.0 against 5.3–5.5); a judge playing the client's own designer, shown the original as well, chose the page built with them in 7 of 11, scoring it 4–5 against 2.5–3.3 on "still ours". The kept traits had been carried over as they stood: tiles in seven unrelated colours, a wooden-framed board covering the hero, a first screen with no lead, an urgent notice left inside the board, products repeated in four lists. The lines above about redrawing, one lead, urgent notices and tidying were added for that and tested the same day on the same three pages (one run, the same judges and prompts). The traits still survived (69–100% of the weighted traits, 5 of 8 visual devices). Blind designers now preferred the page built with the steps in 7 of 11 comparisons, on the association and the chamber in all 7; the client's-designer judge chose it in 12 of 12. The bamboo shop still lost all four blind comparisons: its staggered photographs on tinted blocks, redrawn in the theme's greens, read to a designer who has not seen the original as a template device. A client's own device can look like a stock one to an outsider; when a page has such a device, say so in the report and let the person decide. Two more lines were then tried on the chamber's page. Limiting the hero to one kept device held: what the page led with stayed, and both kinds of judge preferred the result to the page built without the steps (4 of 4 each). Replacing most banners with text links did not: cohesion rose (7.5 against 5.3) and the client's-designer judge liked it, but the traits that lived in those banners went with them (survival back to 46–65%, the level without the steps), every blind judge found the earlier, banner-keeping page the more real site, and photographs cropped to one height were cut through their own lettering. That line now says to order the banners and keep the ones with a character of their own as images; in that form it is untested.

A page whose weight-3 traits are mostly visual is the already-designed page of the rule below: consider leaving its look alone.

- **Keep the client's menu** (its words, order and anchors), not the theme's menu words. Drop a menu item only when the client has no content for it.
- **Map content onto the skeleton in order; drop skeleton sections the client has no content for.** Never invent a section's content (no made-up facilities, news, figures or quotes). A figures band shows only the client's own numbers.
- **Optional slots** for content most real pages have and the skeletons leave out: about/values, process steps, FAQ, cases, an inline booking or quote form. Place them where they read best within the theme's rules; each theme's `theme.md` says where.
- **Page length follows content** within the measured p25–p75 of the theme; the theme's median is a target for an average client, not a cap.
- **Links to pages that do not exist are not made.** A 「자세히」 or 「詳細」 column with no detail page shows the client's own sub-items instead, or links to the booking form.
- **Images**: the client's photographs first; then credited stand-ins of the same kind of place or work (`ui-refiner photos`, openly licensed, listed in the report as images to replace), preferring people at work to empty rooms. In a blind comparison (21 November 2026) judges found a dental page with stand-ins of a dentist treating a child more like a real clinic than a themed page carrying the sample's empty generated rooms, and a logistics page with warehouse stand-ins more real than a white theme with none. Generated images (the theme's `assets/generated/`, made with Grok Imagine or Codex image generation) are mood images: mark them `data-generated`, say so in the footer, never put one where it reads as a claim (a machine shop next to a warehouse name, a generated portrait next to a named doctor), and leave a section on type rather than mislead. The theme samples' fictional clients are the exception: their people are as made up as their names, which the footer says. List the photographs the client needs in the report.
- **Small photographs** (old sites often have 295–770px images): never upscale one past about 1.5×. Show it at its own size (a split hero, a card photo) and leave the large frames to photographs that can fill them.
- **Banners with baked-in type** (card news, posters, campaign banners) are shown whole (`object-fit: contain`), never cropped as photographs.
- **Check first whether the original is already designed.** A theme gives a dated page order, but on a page that already has a strong look it can trade that look for a portal's tidiness (長岡銘竹, 21 November 2026). A small body size or an old platform does not by itself mark a dated page; look at it.
- **Keep the client's data and formats as they are**, errors included: dates, prices and phone numbers in the client's own format; a sale price above the list price or a phone link to a different number is shown as the client has it and listed in the report for the client to check.
- **Outside systems stay outside**: a booking calendar, a cart or a shop platform is linked, never imitated with a form that only looks like it works.
- Start with `ui-refiner theme starter <theme> --out <folder>`: `theme.css`, `theme.md`, `brand.css` (the client's colour and typeface on the tokens) and `STARTER.md` (the photographs the theme needs, with place and ratio). It copies no sample page and no generated image.
- Put client overrides in a separate stylesheet after `theme.css` and `brand.css`; scope any rule that changes grid columns to a desktop media query, or it overrides the theme's phone layout.
- Run `keep check` and `stress` on the result; fix every broken stress row in CSS. Serve the page over `http://127.0.0.1` for `keep check`: on a `file://` page, root-relative form actions (`/login`) resolve to the drive and read as lost.

## Files per theme

`theme.md` (measured basis, tokens, skeleton, components, rules), `theme.css`, `statement.css` (the optional stand-out variant, three themes so far), `sample.html` (a fictional client), `shot-desktop.jpg`, `shot-mobile.jpg`, `assets/generated/` (generated images with `prompts.json`). `generated.check.mjs` checks that every listed generated image is present.

`effects/` holds optional effects shared by the themes (hero video or slides, scroll reveals, a blurred header). A theme lists the ones that suit it under "Effects" in its `theme.md`; so far only `place-photo-quiet` does. See `effects/README.md`.
