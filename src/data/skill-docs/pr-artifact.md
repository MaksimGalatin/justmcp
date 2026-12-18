---
name: pr-artifact
description: Write a one-page reviewer brief for a pull request and publish it to the PR's Artifacts tab on GitHub (gh pr-artifact). The page is Markdown rendered by pandoc into styled HTML with no JavaScript, because GitHub's Artifacts tab runs no scripts. Use after opening a non-trivial PR, or when asked for a "PR page", "PR artifact", "reviewer page", "trang review cho PR" or "artifact cho PR". Skip trivial PRs. For before/after screenshots in the PR description use pr-web-verify; for a side-by-side before/after image or video use showcase.
---

# PR artifact

A one-page brief the reviewer reads before the diff, shown in the PR's **Artifacts** tab and tied
to the head commit. `<skill>` below means this skill's folder.

**GitHub runs no JavaScript in an HTML artifact; inline `<style>` works.** Everything on the page
is rendered at build time: `scripts/build.sh` runs pandoc with `assets/blocks.lua` and
`assets/template.html`, and refuses a page that contains `<script>`. Interactivity is limited to
what HTML and CSS do alone: `<details>`, anchor links, hover. Dark mode follows the viewer's
system setting.

**Skip it for trivial PRs**: a typo, a config value, a dependency bump, a generated-code refresh.

## Steps

1. **Check tools** (once per machine). Missing ⇒ tell the user the install command and stop.
   - `pandoc --version` shows 3.8 or newer ⇒ else `brew install pandoc`
   - `gh pr-artifact --help` ⇒ else `gh extension install github/gh-pr-artifact`
   - Google Chrome or Chromium, for the layout check only (`CHROME=/path/to/chrome` when it is
     not in the default macOS location). Not found ⇒ build without `--check` and say so.
2. **Pick `<dir>`**: a gitignored folder of the repo if one exists, else a temp dir. Never commit
   the page.
3. **Gather facts.** Run the checks the page will report and keep their real output: counts,
   timings, command lines. Compute every number from the source (the diff, the files at the head
   commit), not from memory or the PR description.
4. **Write `<dir>/pr-artifact.md`** in four parts, each a `## ` section:
   - **Why**: the problem in two lines, with the ticket link.
   - **What changed**: the behaviour, not the diff. A diagram when a flow changed.
   - **How it was tested**: a task list of the checks run, with their real results.
   - **Risk**: what could break and where the reviewer should look first.

   No file lists, no retelling of the diff. Open questions go in a last section.
5. **Build and check**: `<skill>/scripts/build.sh <dir>/pr-artifact.md --check`. Fix what the
   check prints, once. To look at the page: `<skill>/scripts/check.sh <dir>/pr-artifact.html
   --shots` saves light and dark screenshots at 500px and 1100px and prints their paths.
6. **Publish**: `gh pr-artifact publish <PR-URL> '<dir>/pr-artifact.html#pr-artifact'`. The same
   name replaces the earlier version; publish again after a push that changes the story.
7. Give the user the PR link and say the page is in the Artifacts tab. Viewers need GitHub's
   Feature preview "Pull Request Artifacts" turned on to see the tab.

## Blocks

| Write in the `.md` | Renders as |
|---|---|
| Front matter `title`, `subtitle`, `date`, `tags: [a, b]`, `footer` | Header with tag chips; footer line |
| No front matter, first line `# Title` | Same header, title only |
| 3 or more `## ` sections | Sticky section nav |
| ` ```stats ` fence, one line per card: `label \| value \| note \| good\|bad` | Stat cards; note and tone optional |
| `> [!NOTE]`, `[!TIP]`, `[!WARNING]`, `[!CAUTION]` as a quote's first line, optional title after it | Coloured callout |
| Table, `\|---:\|` to right-align numbers | Card that scrolls sideways on its own |
| `[42]{.bar}` or `[42]{.bar .s2}` in a cell, 0 to 100 | Bar on a 0-100 scale; `s1` to `s5` pick the colour |
| `[text]{.badge .good}`; tones `good`, `warn`, `bad`, `muted`, none | Status pill |
| `::: {.steps}` around a numbered list | Numbered steps with a connecting line |
| `::: {.cards}` around a list, `**Title** text` per item | Card grid |
| `- [x] done` / `- [ ] todo` | Checklist |
| `<details><summary>Title</summary>` ... `</details>`, blank lines around the Markdown inside | Collapsible box |
| `<figure><svg>...</svg><figcaption>...</figcaption></figure>` | Diagram card |

`assets/example.md` uses every block; build it to see them.

## Diagrams

Draw inline SVG inside `<figure>`. Boxes are real components and arrows are real calls or data.
Colour only with these classes, never literal colours, so both themes work: `box`, `title`,
`sub`, `mono`, `line`, `head` (arrowhead), and `s1` to `s5` for series outlines and labels.
Keep `viewBox` at most 520 wide so it fits a phone. No Mermaid: it needs a script.

## Rules

- **No secrets, production data or customer data.** Everyone who can read the repo can read the
  page.
- Present state only: no history of how the PR got here.
- The build turns off pandoc's smart punctuation and line wrapping, so `--flags` and SVG `<text>`
  stay as written. Write flags and paths in backticks anyway.
