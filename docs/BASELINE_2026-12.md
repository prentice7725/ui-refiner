# Baseline run, December 2026: does the skill beat no skill?

Run on 20 December 2026. The question: on Korean and Japanese pages built by AI tools, does `/ui-refine` make a page look more like a real site than plain Claude does, and do the measured themes do the work on their own?

**Result:** `/ui-refine` came first (judged most like a real site, picked to ship on 5 of 8 judgments), plain Claude came close behind (3 of 8), and the themes alone came last (0 of 8). Every `/ui-refine` run started from a theme, so what put it ahead is the process after the theme (keep, responsive, tasks and stress checks, the craft list), not the theme itself. This is four pages, one run each and one judge model: read it as a direction, not a proof.

## Setup

- **Pages:** four pages from the November holdout set of AI-built pages, two Korean and two Japanese: a pilates studio (built by Claude, AI-look score 57), a tax accounting office (Codex, 28), an osteopathic clinic (Claude, 52) and a licensed nursery school (Codex, 44; scores are from the current `scan`). Each was built from a one-line prompt.
- **Conditions,** each run once with Opus (`claude-opus-5-5`) on a copy of the page:
  - `plain`: "Make this page look less AI-generated. Edit index.html in place." No skill, no CLI.
  - `themes`: the same goal, plus: read the themes README, pick the theme that fits the trade, restyle the page to it, keep all content, links and forms. No skill, no CLI.
  - `refine-cur`: the `/ui-refine` command with the skill and CLI at commit 64299a2 (before this branch's simplification).
- **Judge:** [scripts/refine-bench/baseline-judge.mjs](../scripts/refine-bench/baseline-judge.mjs). Opus sees the original and the three results under shuffled letters (first screen at 1440×900 and the full page), twice per page with two letter orders, and gives each version an AI-look score (1–10, 10 = obviously AI) and a "real site" score (1–10, 10 = a real local site of that trade), then picks one to ship.
- Scripts: [scripts/refine-bench/arm.sh](../scripts/refine-bench/arm.sh) (`plain`, `themes`, `refine-*`) and `shots.cjs`.

## Results

Means over 8 judgments (4 pages × 2 orders):

| Condition | AI look (lower is better) | Real site (higher is better) | Picked to ship | Cost per page | Time per page |
|---|---|---|---|---|---|
| original | 7.9 | 4.0 | 0 | — | — |
| `plain` | 4.3 | 6.5 | 3 | $0.81 | a few minutes |
| `themes` | 5.9 | 5.1 | 0 | $1.38 | a few minutes |
| `refine-cur` | 4.3 | 7.1 | 5 | $3.29 | 14–29 min |

Picked to ship, by page: the pilates studio `refine-cur` and `plain` once each; the tax office `plain` both times; the osteopathic clinic and the nursery school `refine-cur` both times.

What the judge gave as reasons (paraphrased): the `refine-cur` pages had a header that did not break, a photo in the hero, the opening hours on the first screen and a complete page from top to bottom; the `plain` tax office had a specific identity (a serif heading, a rust accent, clear service lists); the `themes` pages were marked down for sections that rendered blank in the full-page screenshot and for stock or illustrated images where a photo was expected.

Rendered checks on the same pages (`scan`, `keep check` against the original):

| Page | AI-look score: original / plain / themes / refine-cur | Lost from the original |
|---|---|---|
| pilates | 57 / 14 / 0 / 0 | `plain` lost 1 figure |
| tax office | 28 / 14 / 0 / 0 | nothing |
| osteopathic clinic | 52 / 0 / 0 / 0 | nothing |
| nursery school | 44 / 33 / 0 / 0 | nothing (see below) |

On the nursery school, `keep check` first reported the logo as lost for `themes` and `refine-cur`. The "logo" was the hero photograph: an inline `data:` image whose 372,000-character base64 text happened to contain "logo". This branch fixes `keep`: a `data:` URL no longer counts as an image's name, and a picture taller than 160px near the top is not taken for the logo unless its own name says so. With the fix, nothing is lost on any page except the one figure `plain` dropped.

## What it means

1. **The process is the value, not the themes.** Themes alone lost to plain Claude. The skill's checks (nothing lost, no layout break from 1920 to 320px, the visitors' tasks still reachable, worst-case copy) are what the judge's reasons point to. So the simplification in this branch keeps every step of the refine loop and cuts only prose and the parts a Korean or Japanese trade page does not use (the three-directions procedure moved to `reference/directions.md`).
2. **An AI-look score of 0 is not a human-looking page.** All `themes` pages scored 0 in `scan`, yet the judge rated them more AI-looking than the `refine-cur` and `plain` pages. The scan score works as a guard against known tells; it cannot say a page is good.
3. **Plain Claude is a strong baseline at a quarter of the cost.** It won one page outright. Where the skill's extra cost buys the most is pages where the layout breaks or the visitor's key facts (hours, booking) must stay on the first screen.

## Limits

- Four pages, one run per condition, one judge model from the same family as the builder. A second judge model and more pages would make this firmer.
- Some `themes` sections may have been blank only in the screenshot (content that fades in on scroll and never triggered); the judge saw what a screenshot shows.
- The pages were AI-built from one-line prompts, not real client sites; real-site refinement was measured separately in [REAL_USE_2026-12.md](REAL_USE_2026-12.md).
