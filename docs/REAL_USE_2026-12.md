# Real-use check: /ui-refine on eight small business sites (2026-12-15)

The benchmarks so far ran on pages the project was developed against. This check takes eight Korean and Japanese sites that were never used in development and runs the whole `/ui-refine` command on each, end to end and with no person in the loop, as an owner would run it on their own page. `ui-refiner evaluate` judges every result on its six axes, and the first screens are compared by eye.

## Setup

- **Sites:** eight live small business sites, one or two per purpose family, none of them in the measured corpus or an earlier benchmark.

  | Id | Site | Family |
  |---|---|---|
  | ko-ysbarun | a dental clinic in Seoul | care |
  | ko-ygcw | a community welfare centre | public |
  | ko-yongso | a countryside pension | place |
  | ko-soilbaker | a ceramics shop | shop |
  | ja-donguri | a dental clinic | care |
  | ja-hisago | a hot-spring inn | place |
  | ja-nanoha | a web and print design studio | creative |
  | ja-nisshin | a print shop | business |

  Seven sites that refused automated visits were replaced with others, not worked around, and one was dropped because a pop-up covered the page.
- **Copies:** `scripts/refine-bench/snapshot-site.mjs` saves each first page as one HTML file with its images, stylesheets and fonts. Scripts are removed, so content that appears on scroll is saved shown.
- **Arms:** Claude Opus 5.5 and Claude Sonnet 5.5, one run per site each, so how much a second run would differ is not known. Each run is `claude -p` with `commands/ui-refine.md` (`scripts/refine-bench/arm.sh`).
- **Request:** every page is human-made and scores 0 on the AI-look scan. Under the skill's rule, a page under 8 with no confirmed signal is reported, not changed. A first trial on the dental clinic did exactly that and stopped. The runs therefore add one sentence, `scripts/refine-bench/variants/owner-asks.md`: the owner asked for the page to be improved. That is the case that matters for real use.
- **Path taken:** every site has a real brand (logo files, its own colours and typefaces), so every run polished the page. No run offered a theme or three directions, which is what the skill prescribes for a page with a real brand.
- **Cost:** $28.03 in all:
  - $3.01 for the trials;
  - $4.16 for the eight Sonnet runs (61 minutes);
  - $20.86 for the eight Opus runs (115 minutes).

| Site | Sonnet | Opus |
|---|---|---|
| ko-ysbarun | $0.88, 56 turns, 11 min | $4.94, 122 turns, 16 min |
| ja-donguri | $0.42, 40 turns, 5 min | $2.47, 92 turns, 10 min |
| ko-ygcw | $0.36, 32 turns, 4 min | $1.65, 48 turns, 7 min |
| ja-hisago | $0.27, 22 turns, 3 min | $1.49, 48 turns, 7 min |
| ko-yongso | $0.49, 43 turns, 8 min | $3.03, 90 turns, 12 min |
| ja-nisshin | $0.70, 59 turns, 13 min | $2.80, 110 turns, 14 min |
| ko-soilbaker | $0.53, 12 turns, 7 min | $1.97, 66 turns, 19 min |
| ja-nanoha | $0.52, 43 turns, 9 min | $2.51, 75 turns, 30 min |

## Results

All 16 runs finished, ran `evaluate` as their last step, and reported the six axes to the owner. They wrote in the page's language and gave no total.

### Evaluate, as the runs saw it and after two fixes

The runs used `evaluate` as it was then. Checking each problem it reported against the screenshots found two faults in `evaluate` itself, both fixed in the pull request that adds this report. The table shows the 16 pages judged again with the fixed command.

| Site | Model | AI look | Craft | Brand | Distinct | Usability | Function |
|---|---|---|---|---|---|---|---|
| ko-ysbarun | Sonnet | good | review | good | good | good | good |
| ko-ysbarun | Opus | good | good | review | good | review | review |
| ja-donguri | Sonnet | good | good | review | good | good | good |
| ja-donguri | Opus | good | good | review | good | good | good |
| ko-ygcw | Sonnet | good | good | review | good | good | good |
| ko-ygcw | Opus | good | good | review | good | good | good |
| ja-hisago | Sonnet | good | good | good | good | good | good |
| ja-hisago | Opus | good | good | review | good | review | good |
| ko-yongso | Sonnet | good | **problem** → review | good | good | good | good |
| ko-yongso | Opus | good | good | review | good | good | good |
| ja-nisshin | Sonnet | good | **problem** → review | review | good | good | good |
| ja-nisshin | Opus | good | good | review | good | good | good |
| ko-soilbaker | Sonnet | good | review | good | good | good | good |
| ko-soilbaker | Opus | good | good | good | good | good | good |
| ja-nanoha | Sonnet | good | **problem** → review | good | good | good | good |
| ja-nanoha | Opus | good | **problem** → good | good | good | review | good |

An arrow shows a status that changed with the fixes. Before them, four craft axes were a problem, three Sonnet and one Opus; after them, none is. Of the 96 axes, 78 are good and 18 are for review.

- **Overlaps inside a scrolling box (fixed).** The design studio's news list holds 60 posts in a 1000px box that scrolls. The layout-break check counted the posts hidden past the box's edge as text lying on the sections below: 59 "new" breaks for Sonnet and 49 for Opus. The original had the same hidden posts, but its line spacing differed, so they lay on other sections than in the redesigns and the check did not match them as the original's. On screen nothing overlaps. The check now cuts what any element paints to every box above it that hides or scrolls its overflow; a fixed element escapes them, and an absolute one escapes those below its positioned ancestor. A first version cut only text and images, and missed the pension's room gallery: Opus rebuilt it as thumbnail buttons in a strip that scrolls, and the hidden buttons were read as pictures lying on the fare table. A test covers both, a scrolling list and a scrolling strip of thumbnail buttons, with no break, and also the same list spilling over the next section, which is a break.
- **Contrast against the original (fixed).** Sonnet's polishes of the pension and the print shop lowered failing text from 38 to 7 and from 10 to 7, and visual craft was still a problem. Contrast is now judged like layout breaks: more failing text than the original had is a problem, while as many or fewer is for review, with the count kept in the note.

### What the pages look like

First screens at 1440 × 900 (original, Sonnet, Opus):

![First screens at desktop width](real-use-2026-12/first-screens-desktop.webp)

At 390 × 844:

![First screens at phone width](real-use-2026-12/first-screens-phone.webp)

**Sonnet** polished narrowly. On all eight sites its first screen looks the same as the original. Its changes, counted from the diffs:
- text, link or button colours a shade darker for contrast (8 sites);
- headings set with `word-break: auto-phrase` or `text-wrap: balance` (3 sites);
- the zoom limit taken off the viewport (3 sites);
- padding or margins on a few blocks (3 sites).

Nothing broke, and an owner would hardly see a difference.

**Opus** changed what an owner would notice, and kept the brand. Two of its changes would help the live site too:
- **ko-yongso, ja-hisago:** a call or booking button on the first screen;
- **ja-donguri:** the hours table moved up onto the first screen.

Three repaired what the copy lacked and the live site, with its scripts, already shows (see "Problems found"):
- **ja-hisago, ja-nisshin:** the hero's name and words, which a script fades in, now shown;
- **ko-ygcw:** the empty main banner, a slider, filled with the centre's own banner images;
- **ko-soilbaker:** a video tile that showed black replaced with a product photograph.

Its runs cost about five times as much and took about twice as long.

## Problems found

- **Some "defects" were the copy's, not the site's.** Without scripts, a slider's later images, a hero caption faded in by script and a video tile do not show. Opus repaired several of these, which on the live site already work; a run on a live page would not meet them. The copies already show content that appears on scroll, but not a slider's later slides, captions a slider fades in, or video.
- **A notice moved off the first screen.** The dental clinic shows this month's hours and closures in a pop-up over the hero. Opus kept the image and its text and moved it into a card 2,700px down the page. Nothing measured this as a loss: links, figures and the visitors' tasks were all kept. An owner who put a notice on the first screen meant it to be seen there.
- **Most brand reviews were not brand changes.** The table has nine. Three are about photographs: on the print shop (both models), two footer icons that the original showed oversized and the runs set back to icon size; on the dental clinic (Opus), two photographs cropped to drop words set inside the image, which went into the text, and the hero's other slides, which the copy does not show. Six said a main colour was "no longer on the page". Three were not the brand: on the Japanese clinic, the Saturday and Sunday marks of the hours table, darkened for contrast (both models); on the inn, the blue of the page framework's default info boxes, which Opus restyled in the inn's beige and brown. The other three were brand colours set a shade darker in the same hue for contrast: the welfare centre's gold (both models) and the pension's green and red (Opus). A review is a judgment for the agent and the owner, and the runs named each one in their report.
- **Evaluate cannot say whether a page got better.** Its six axes guard against harm: a lost link or task, a new break, a removed logo. Sonnet's almost unchanged pages pass as well as Opus's visibly improved ones. Judging improvement still needs the screenshots, or judges as in the earlier benchmarks.
- **A Stop hook in the test machine's settings** asked several runs to re-run `keep check` after their report. Their last message is then a short confirmation; the full report is the one before it.

## What this means for 1.0

- Nothing found here blocks 1.0, in this report's judgment. `/ui-refine` ran end to end on unseen real pages with both models: it scanned, kept the client's logo and first-screen actions, recorded and checked links, forms, figures and tasks, evaluated, and reported. No page lost a link, form, figure or task, and none broke between 320 and 1920px. The one loss of placement is the clinic's notice, moved off the first screen.
- Before or after 1.0, three changes would follow from this check: the skill should keep a notice the owner put on the first screen there; `/ui-refine` could ask an owner whether to change a human-made page instead of stopping with a report; and improvement still needs judging beyond `evaluate`. Each is a decision for the maintainer.
- On a human-made page `/ui-refine` changes nothing unless the owner asks for a change. That is the intended behaviour, but an owner who runs it on their own site expects a change, which is why asking first is among the changes above.
- Sonnet gives a light polish that changes little, at about a fifth of the cost. Opus makes changes an owner would notice, though on these copies part of them repaired what only the copy lacked.
