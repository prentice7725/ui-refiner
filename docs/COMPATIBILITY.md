# Compatibility in 1.x

From 1.0.0, the items below stay as they are for every 1.x release. A script, CI job or agent that uses only them
keeps working until 2.0. `test/compat.test.mjs` fails when one of them changes, so a change cannot ship by accident.

## What 1.x keeps

**Requirements.** Node.js 22.18 or later, and Chromium installed by Playwright (`npx playwright install chromium`).
`ui-refiner doctor` checks both, the data files the commands read and the vendored code's checksums.

**Commands.** Every command in `ui-refiner help`:

| Group | Commands |
|---|---|
| Review a page | `scan`, `evaluate`, `responsive`, `stress`, `similarity` |
| Keep what the original had | `keep record`, `keep check`, `tasks record`, `tasks check`, `tasks add`, `tasks remove` |
| Themes and directions | `theme list`, `theme recommend`, `theme starter`, `directions`, `directions deal`, `directions record`, `directions verify`, `system extract`, `system check`, `photos` |
| Project memory | `memory show`, `memory approve`, `memory reject`, `memory retire`, `prefer add`, `prefer remove`, `prefer list`, `prefer suggest`, `allow add`, `allow remove`, `allow list` |
| Quality gate | `init`, `check`, `review packet`, `review validate`, `guidance`, `rules`, `guide`, `preserve record`, `export`, `baseline create`, `visual candidate`, `visual approve`, `upstream check` |
| Setup | `doctor`, `help` |

**Flags.** Every flag `ui-refiner help` shows for a command keeps its name and meaning for that command. An unknown
flag is an error (exit 2), never ignored.

**Exit codes.**

| Code | Meaning |
|---|---|
| 0 | The checks passed. A manual review may remain (`review` items in `evaluate`, advisory sheets). |
| 1 | Findings: something the command checks for failed (an `evaluate` axis with a problem, a lost link in `keep check`, a break in `responsive`, a lost task in `tasks check`, drift in `directions verify` or `system check`, findings in `check`). |
| 2 | The command could not run: a bad flag or argument, a page that did not load, Chromium missing, a check that was not covered. |
| 3 | `check` only: a scoped pass, never full approval. |

Advisory commands (`scan`, `similarity`, `theme recommend`, `theme starter`) exit 0 whatever they find.

**JSON.** The top-level fields of these files, and of the same data printed with `--json`, keep their names and
types. Files that carry `schemaVersion` keep version 1 through 1.x.

| File | Written by | Fields kept |
|---|---|---|
| `scan.json` | `scan` | `schemaVersion`, `tool`, `advisory`, `blocking`, `url`, `scannedAt`, `lang`, `langSource`, `locale`, `aiLook`, `quality`, `views`; inside `aiLook`: `score`, `band`, `verdict`, `signals`, `breakdown` |
| `evaluation.json` | `evaluate` | `schemaVersion`, `tool`, `evaluated`, `target`, `original`, `family`, `ok`, `axes`; each axis has `id`, `status`, `notes`, `measures` |
| `ui-refiner-keep.json` | `keep record` | `schemaVersion`, `recorded`, `target`, `url`, `links`, `forms`, `fields`, `facts`, `brand` |
| `ui-refiner-keep-check.json` | `keep check` | `target`, `links`, `forms`, `fields`, `validation`, `facts`, `added`, `brand`, `ok` |
| `ui-refiner-tasks.json` | `tasks record` | `version`, `target`, `family`, `tasks` |
| `responsive.json` | `responsive` | `target`, `compare`, `ok`, `issues`, `switches` |
| `similarity.json` | `similarity` | `schemaVersion`, `tool`, `advisory`, `pages`, `pairs`, `themes`, `places` |

The `evaluate` axis ids are `ai-look`, `craft`, `brand`, `distinct`, `usability` and `function`, in that order. An
axis status is one of `good`, `review`, `problem` and `not measured`.

**Files a command writes.** `scan` writes `scan.json`, `DESIGN_REVIEW.md`, `scan-desktop.png` and `scan-mobile.png`
into its `--out` folder; `evaluate` writes `evaluation.json` and `EVALUATION.md` into its own.

**Environment.** `UI_REFINER_HOME` (where the refine log and taste are kept) and `UI_REFINER_LANG` (report language).

**Themes.** A theme id that `theme list` shows stays available through 1.x. Themes can be added.

## What can change in a 1.x release

- New commands, flags, JSON fields, axes notes, themes and report sections. Read JSON by field name and ignore
  fields you do not know.
- Scores, thresholds, signals and their weights: the AI-look score is recalibrated as more sites are measured, so a
  page can score differently after an update. Gate on `verdict`, `ok` or the exit code, not on a fixed score.
- The wording and layout of the Markdown and HTML reports, and the language they are written in.
- The measured reference data under `data/`, and the contents of a theme (its CSS, sample and photographs).
- The skill and command prompts, and anything under `src/` that `bin/ui-refiner.mjs` does not expose.

## Removing something

A command, flag, field, exit code meaning or theme from the lists above is removed or renamed only in 2.0. Before
that, the release notes mark it deprecated and the command prints a warning on stderr for at least one minor release.
