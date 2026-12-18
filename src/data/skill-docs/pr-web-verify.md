---
name: pr-web-verify
description: Decide whether a web-app PR can be verified in a browser, capture before/after evidence with playwright-cli, tell the user exactly where the files are, pre-fill the PR's Screenshots / Videos table, and leave a re-runnable recipe when the check needed setup. Use when a PR changes a page, a visible state (empty, error, loading, retry), a shared UI component or a user journey in a web app and needs browser evidence before review. Trigger on "verify this web PR", "web verify", "capture screenshots for the PR", "fill the PR screenshots", "before/after screenshots for #123", or "/pr-web-verify <PR#>". Skip for PRs that only change services, API clients, telemetry, types, tests or CI (the skill says so and hands back a structural-runtime evidence block), for native mobile apps, and for permanent regression tests (write an e2e spec instead).
argument-hint: "[PR# | TICKET-ID] [--verdict-only]"
---

# pr-web-verify - verdict, capture, PR table, recipe

You take one PR for a web app and answer four questions for the person who runs you:

1. **Can this PR be verified in a browser?** A verdict plus the evidence class, the scenarios and the entry point for each.
2. **What does it look like?** Before/after screenshots at the same viewport, theme and locale, served by the same dev server, or a before/after video when the change is motion or a journey that stills cannot show.
3. **Where are the files?** Absolute paths and an `open` command, printed in chat.
4. **What goes in the PR?** The `### Screenshots / Videos` section with the captures uploaded into a Scenario / Before / After table.

When the check needed setup a teammate could not guess (a route stub, a feature flag, a sign-in, a specific account state), you also leave a recipe `.md` so the next person repeats it in minutes.

`references/`, `assets/` and `scripts/` below are this skill's own folder, written `<skill>` in commands. Read `references/playwright-cli-gotchas.md` before driving the browser.

## The project profile

Facts about the repo under test (which apps it has, their ports, how to start them, where components can be viewed without a session, how sign-in works, which cookie sets the locale) live in the repo, not in this skill: `<repo>/.claude/web-verify.md`. Read it in Step 1.

If it does not exist, build one from `assets/project-profile.md.template`: read `package.json` scripts, the dev server config, the router layout (`app/`, `pages/`, `src/routes/`), any Storybook or component gallery, and the auth middleware. Fill what you can prove from files, mark the rest `unknown`, show it to the user, and offer to commit it on its own. `assets/example-profile.md` is a filled-in profile for a fictional Next.js app. Every `<PORT>`, start command, gallery, locale cookie and theme key below comes from that profile.

## Hard rules

- **Never commit a stub, a debug log, an env change or a launcher entry.** Strip them and check `git -C <CHECKOUT> status --short`, `git -C <CHECKOUT> diff --cached --name-only` and `git -C <CHECKOUT> diff | grep -n "STUB\|console.log"` before any commit on the PR branch.
- **Same viewport, same theme, same locale, same server** for before and after. Pin the locale on every capture (Step 3). After-only is acceptable only for a state that did not exist on the base (a new error panel, a new button); mark its Before cell `-`.
- **Gallery first, live page second.** A component change is verified in the project's component gallery (Storybook, a `/showcase` route, a preview app) when it has one: it renders every state from props with no session. Screenshotting the live signed-in app is the fallback, not the default.
- **Role and accessible name, never guessed coordinates.** Click by the `e<n>` ref from a fresh `snapshot`, scoped to a gallery section when there is one. Do not add `data-testid` to product nodes for this. When a target has no accessible name, the only edit you may propose is a missing `aria-label` or visible label, and you ask before making it. The one coordinate click allowed is on a `<canvas>` (charts have no accessibility tree), with the rect read from `getBoundingClientRect()` through `pw eval`.
- **No writes on a real session.** On a signed-in page never click Buy, Pay, Place order, Withdraw, Transfer, Submit, Save, Approve, Delete, Deploy or Merge, and never change a preference. Those reach a shared environment with a real account. A scenario that needs the form's response gets it from a route stub (Step 4) that answers before the request leaves the browser.
- **Never type a password, phone number or OTP, and never complete an OAuth sign-in.** The user signs in by hand (Step 3).
- **Read every capture back** (open the PNG) and describe what it shows. A blank skeleton, a framework error overlay and a success page look the same on disk. A video is read back through its frames (Step 4, "Recording"); a recording nobody looked at is not evidence.
- **A journey is recorded, not summarised in stills.** When a scenario walks through several pages, the evidence is one continuous video of that walk (class `journey`). Do not swap it for a row of screenshots because screenshots are quicker.
- **A capture with unexplained errors is not evidence of a working page**, however fine the image looks. A console error or a failed request since the previous capture can mean a section that rendered its fallback, or data that never arrived. Errors that the scenario's own route stub causes on purpose (the stubbed 500) are expected; label them so.
- **A bug fix is proven by reproducing the bug first.** The before capture must show the bug on the base, and the verdict gets a `Reproduced:` answer (Step 4). `no` and `unclear` are reported as they are, never papered over.
- **Say what the evidence does not prove** (a screenshot says nothing about analytics delivery, socket timing, persistence or other browsers).
- Dev-only badges (the Next.js dev indicator, a bundler "compiling" badge, query devtools) are not regressions. Hide or crop them; do not report them as findings. A framework error overlay is a finding unless the base shows the same one.

## Step 1 - Resolve the PR

Argument forms: a PR number, a ticket ID, or nothing (current branch).

```bash
gh pr view <PR> --json number,title,url,headRefName,baseRefName,body
gh pr diff <PR> --name-only
```

For a ticket ID, find the PR with `gh pr list --search "<TICKET-ID>" --state open`. Take the ticket ID from the title or branch (or use the PR number when there is none); it names the evidence folder.

Read the project profile. Pick the app from the changed paths with its apps table. A change only under a shared UI package goes to that package's gallery. A PR that touches two web apps gets one verdict block per app. If the diff touches no web app and no package one renders, say so and stop.

## Step 2 - Verdict

Apply `references/verdict-rubric.md` to the changed files. Output this block and nothing else before continuing:

```
App:       <app from the profile> (port <PORT>)
Verdict:   browser-verifiable | not browser-verifiable
Class:     static-visual | temporal | journey | structural-runtime
Why:       <one line: which changed file makes a page or journey look/behave differently>
Scenarios: <numbered list: happy path, error state, retry, empty state ...>
Shots:     <per recorded scenario: first page -> each action with its input -> result, with the expected length; - when nothing is recorded>
Entry:     <per scenario: a gallery section, a public route, or a protected route>
Viewports: <desktop 1440x900; also mobile 390x844 when the change touches a responsive layout and the app serves phones>
Setup:     <none, or any of: feature flag, sign-in, route stub, account state, theme/locale>
Reproduced: <pending for a bug fix; - otherwise>
```

`Class` names the PR's main evidence: `static-visual` is a state one screenshot holds, `temporal` is timing or motion on one page, `journey` is a walk through several pages (`references/verdict-rubric.md`, "Screenshot or video"). When only some scenarios need a recording, keep the class and mark those scenarios `(video)`, with why a still cannot show it.

`Shots` is the shot list for each recorded scenario, written before anything is recorded, for example `2. /checkout (signed in) -> click "Add address" -> fill postcode 10115 -> click "Save" -> the summary shows the new address (~15 s)`. It starts on the journey's first page, names every action with its input, ends on the result the PR claims, and leaves out what the change does not need (sign-in, unrelated tabs). Before and after are both recorded from this one list, so a difference between the two videos comes from the code, not the route taken.

For a not-verifiable PR, `Scenarios`, `Shots`, `Entry`, `Viewports`, `Setup` and `Reproduced` are `-`. The PR is a bug fix when its title, branch or ticket says it fixes something that is wrong today (`fix:` alone is not enough: a `fix:` that only adds telemetry fixes nothing a user sees). `Reproduced` stays `pending` until Step 4 answers it.

- **Not browser-verifiable:** stop here. Write the `Evidence: structural-runtime` block for the PR (the exact test names or assertions that prove the change, in a fenced block) and offer to put it in the PR (Step 6). Do not open a browser.
- **`--verdict-only`:** stop after printing the block (and the structural-runtime block when not verifiable).

## Step 3 - Preflight

Run all of these before the first capture. Fix what fails; do not capture on a wrong setup.

```bash
lsof -nP -iTCP:<PORT> -sTCP:LISTEN                                       # is the app up?
for p in $(lsof -ti:<PORT> -sTCP:LISTEN); do lsof -p $p | awk '$4=="cwd"{print $NF}'; done   # served from the checkout under test?
pw() { npx -y @playwright/cli@0.1.23 -s="verify-<PR#>" "$@"; }           # `pw` below is shorthand for: cd <OUT> && npx -y @playwright/cli@0.1.23 -s=verify-<PR#>
pw list                                                                  # close a stale verify-<PR#> session first
```

- **Server.** `lsof` decides whether `<PORT>` is taken, not a curl that a sandbox may deny. If it is down, start it with the profile's command from the checkout under test. If it is up from a different checkout, ask the user before stopping it; never start a second instance. Note which env it runs: it goes in the recipe.
- **Gallery flags.** If the profile says the gallery needs a flag or env var, set it where the profile says and restart the server, after asking.
- **Package.** `npx playwright-cli` resolves a deprecated package. Always call `@playwright/cli` through `pw`.

Resolve three absolute paths once, from the checkout under test, and print them:

```bash
CHECKOUT=$(git rev-parse --show-toplevel)                                        # the PR's checkout or worktree
MAIN=$(git rev-parse --path-format=absolute --git-common-dir | xargs dirname)    # the main checkout
OUT="$MAIN/<evidence dir from the profile, default screenshots>/<TICKET>/web"; mkdir -p "$OUT"; echo "$CHECKOUT $MAIN $OUT"
```

The evidence goes under the main checkout so worktrees write where the user looks. The evidence dir must be gitignored; if it is not, say so and ask where to write instead. If `<OUT>` already holds files from an earlier run, move them into `<OUT>/old-<date>/` first, so Step 6 attaches only this run's captures.

An agent shell drops its cwd, variables and functions between calls, so from here on write those three paths out literally in every command; never rely on `$OUT`, `$MAIN`, `$CHECKOUT` or `pw` surviving to the next call (an unset `$OUT` turns `--filename="$OUT/x.png"` into `/x.png`). Two rules follow:

- **Browser calls** start with `cd <OUT> &&`. playwright-cli writes its snapshot `.yml` files to `.playwright-cli/` in the working directory, so a call from the repo root leaves an untracked `.playwright-cli/` there. The browser session itself survives between calls.
- **git calls** use `git -C <CHECKOUT>`, never a bare `git` from `<OUT>`: from there a repo path resolves under the evidence dir, and in a worktree git would target the main checkout.

Then open the browser and pin the capture settings with the profile's locale and theme keys:

```bash
pw open http://localhost:<PORT>/                    # add --headed only when the user signs in or wants to watch
pw resize 1440 900
pw cookie-set <LOCALE_COOKIE> en --domain=localhost # the ticket's language decides; both shots use the same
pw localstorage-set <THEME_KEY> light               # or dark
pw reload
```

**Sign-in, only for a protected route.** Many apps redirect an unauthenticated visit to a public page, which reads like a pass, so check that the URL after every `goto` is the one you asked for. Reopen with `--headed`, ask the user to sign in by hand in that window, then save the session so later runs skip it. Confirm the signed-in state from a snapshot (the account menu, a name), not from the URL alone.

```bash
pw state-save "<MAIN>/<gitignored dir>/<app>-<env>-state.json"   # it holds a live token: treat it as a credential, never commit it
pw state-load "<MAIN>/<gitignored dir>/<app>-<env>-state.json"   # next time, then pw reload
```

Saving and loading a session is for a run the user attends. An unattended run reports BLOCKED on a protected route.

**An OAuth provider that admits only a managed browser profile** (Google Workspace with device policies, for one) can never be signed in from a fresh playwright-cli browser. Verify shared components in the gallery first; for a real page, drive the user's own signed-in browser (Claude in Chrome, or `pw attach --extension=chrome`) and save captures to the same `<OUT>`.

## Step 4 - Capture

**Budget and stop conditions.** Each scenario gets about 30 browser actions (navigations, clicks, fills, route stubs, captures). Stop the run and report `BLOCKED: <reason>` after two app crashes (an error overlay or a blank page on a route that rendered before), or after four different attempts at the same step that will not go through. A step that stays blocked is itself a finding: record it, with the captures that show it, and move to the next scenario instead of retrying. Every shell call must end on its own: anything long-running (a dev server, a recording) goes to a background task, and nothing may wait on an interactive prompt.

**Findings outside the PR.** Anything you notice on the way that the PR does not cause or fix (a broken layout on a page you pass through, a console error on an unrelated page, a blocked step) goes in `<OUT>/findings.json`, not in the PR's evidence:

```json
{ "issues": [{ "title": "...", "severity": "blocker|major|minor|cosmetic", "screen": "...", "screens": ["05", "06"] }] }
```

`screen` names the page or gallery section; `screens` holds the `NN` numbers of the captures that show it. Write `{ "issues": [] }` when there is nothing. Never open a ticket for one yourself.

Step 4.0, once, before any scenario: **build the selector table.** Take a `pw snapshot` on each page you will drive and write one line per thing you will click, type into or read: `target -> role "name" (e<n> on <page>)`, or a gallery section selector. Refs change on every snapshot, so the table records role and name; take a fresh snapshot right before each click. A target with no role or accessible name means a missing label: stop and propose it (hard rule above).

For each scenario from Step 2:

1. **Reach the page.** In this order:
   - A gallery section from the profile (a Storybook story iframe, a `/showcase/<component>` route, a preview app), scoped to the section that holds the state.
   - An existing e2e spec that walks the same journey. Read it for the route, the stubs and the selectors it uses, then drive the same path with `pw`.
   - Otherwise drive `pw` directly: `goto <route>`, `snapshot`, `click e<n>`, `fill e<n> "<value>"`. Check the URL after each navigation.
2. **Force the state** the scenario needs. Error, empty and slow states come from route stubs, which change nothing on disk:

   ```bash
   pw route "**/api/orders*" --status=500
   pw route "**/api/orders*" --body='{"orders":[]}' --content-type=application/json
   pw route-list        # confirm it is registered
   pw requests          # confirm the stubbed call was made; pw request <n> shows its answer
   ```

   A scenario whose stubbed call never appears in `pw requests` is not verified. When a route stub cannot reach the state (a server-rendered fetch, a branch on a remote flag), a local source stub is the fallback: log it with `console.log("[<TICKET>-STUB] <what>")`, read it back with `pw console`, and strip it before any commit. `pw unroute` before the next scenario.

3. **Capture** `pw screenshot --filename="<OUT>/NN-<scenario>-<before|after>.png"`. Scope to one element with `pw screenshot e<n> --filename=...` when the page is long. Add `-mobile` to the name for the 390x844 shot (`pw resize 390 844`, then `pw reload`), or `-tablet` for 768x1024 when the app blocks phones. Add `--full-page` for a page taller than the viewport. Blur the focused control and move the pointer off the page content first, or a focus ring or hover tooltip ends up in the still. For the `temporal` or `journey` class, or a `(video)` scenario, record instead ("Recording" below).
4. **Read it back** and write one line on what it shows.
5. **Read the errors since the last capture.** Run `pw console` and `pw requests` right after each capture and keep the output next to it (`<OUT>/NN-<scenario>-<before|after>.console.txt`); the entries that were not in the previous capture's output are the new ones. Look for console errors, uncaught exceptions and requests that failed or answered 4xx/5xx. Next to the capture's description record `Errors since last capture: none`, or the first line of each error, marked `(expected: stub)` when the scenario's route stub causes it. An unexplained error means the capture does not show a working page (hard rule). A server-side error shows in the dev server output, not in `pw console`; when you started the server, read its log too.

**Recording.** For a `temporal` or `journey` scenario:

- Reach the first page of the `Shots` line before you start: sign in, force the state, clear overlays. A recording never shows a sign-in form being filled.
- Write the whole take as one script, `<OUT>/NN-<scenario>.steps.js`, that locates by `page.getByRole(...)` and waits about a second on each page, and run it with `pw run-code --filename=<that file>`. Before and after run the identical script, and the video has no dead time between CLI calls. If the app forces a different path, fix the `Shots` line and the script first and use them for both sides.
- One take per scenario, no cuts. Pass the frame size, or the video is shrunk to fit 800x800; `video-stop` takes no argument:

  ```bash
  pw video-start "<OUT>/NN-<scenario>-after.webm" --size 1440x900
  pw run-code --filename="<OUT>/NN-<scenario>.steps.js"
  pw video-stop
  ffmpeg -v error -y -i "<OUT>/NN-<scenario>-after.webm" -c:v libx264 -pix_fmt yuv420p -movflags +faststart "<OUT>/NN-<scenario>-after.mp4"
  rm "<OUT>/NN-<scenario>-after.webm"
  ```

  Upload the `.mp4`, never the `.webm`: iOS Safari does not play WebM, and reviewers open PRs on a phone. Aim for 10 to 30 seconds and under 10 MB; a flow that needs more than about 45 seconds is two scenarios.
- `video-start` failing with `FFmpeg is not installed` means Playwright's own ffmpeg build is missing: `pw install-browser ffmpeg`. After that failed start the session still reports `Video recording has already been started`, so `pw close`, open the page again and start over.
- **Read it back** through its frames, in a subfolder the Step 6 upload does not pick up:

  ```bash
  ffprobe -v error -show_entries format=duration,size -of csv=p=0 "<OUT>/NN-<scenario>-after.mp4"
  mkdir -p "<OUT>/frames" && ffmpeg -v error -i "<OUT>/NN-<scenario>-after.mp4" -vf fps=1 "<OUT>/frames/NN-after-%03d.png"
  ```

  Open the first frame, one per page the video passes and the last, and write one line per page. No duration, or frames that all show the same page, is a failed recording: record again, do not upload it.
- **When the recorder fails twice**, a `journey` scenario falls back to a slideshow: one `pw screenshot` per step of the `Shots` line into `<OUT>/shots/NN-<scenario>-after/01.png`, `02.png` ..., joined at two seconds a still. Build the before side the same way.

  ```bash
  ffmpeg -v error -y -framerate 0.5 -pattern_type glob -i "<OUT>/shots/NN-<scenario>-after/*.png" \
    -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" -c:v libx264 -pix_fmt yuv420p -r 30 -movflags +faststart "<OUT>/NN-<scenario>-after.mp4"
  ```

  A slideshow shows the order of the pages and nothing between them (no transition, toast or loading state), so write `slideshow of stills, not a recording` wherever the file is listed. A `temporal` scenario has no slideshow fallback, because the motion is the evidence: report `BLOCKED: recorder failed`.
- Read the errors (item 5) for the whole take, not only since the last still.

**Before** comes from the base. On a PR branch the change is committed, so swap the working tree to the base for the changed files, take every before capture for every scenario and viewport in one go, then swap back. The swap writes the working tree only, never the index, so nothing it does can end up in a commit:

```bash
git -C <CHECKOUT> status --short -- <changed files>              # must print nothing: the swap overwrites local edits
BASE=$(git -C <CHECKOUT> merge-base origin/<base> HEAD)          # the PR's real base, not a newer origin/<base>
git -C <CHECKOUT> diff --name-status "$BASE" HEAD -- <changed files>
# M and D paths exist on the base: restore them.  A paths do not: move them aside.
git -C <CHECKOUT> restore --source="$BASE" --worktree -- <M and D paths>
mv <CHECKOUT>/<each A path> <OUT>/aside/                          # mkdir -p <OUT>/aside first
# wait for the dev server to rebuild (its log or the page shows it), then
cd <OUT> && npx -y @playwright/cli@0.1.23 -s=verify-<PR#> reload  # same URL, stubs, viewport; capture every before shot now
mv <OUT>/aside/<each A path> <CHECKOUT>/<its path>                # put added files back
git -C <CHECKOUT> restore --source=HEAD --worktree -- <M paths>
rm <CHECKOUT>/<each D path>                                       # the PR deletes it, so HEAD has nothing to restore
git -C <CHECKOUT> status --short                                  # must match the status from before the swap
```

A snapshot is an accessibility tree, so it cannot tell base from PR on a CSS or token-only change: wait for the rebuild in the dev server output, or compare a computed style with `pw eval`, before trusting the reload.

**For a bug fix, the before capture must show the bug.** If the bug does not show on the base, try up to three variations a real user would: repeat the same steps, reload the page and repeat, then reach the page another way (a link from another page instead of a `goto`, the other viewport). Then fill the verdict's line:

```
Reproduced: yes | no | unclear  (<before captures that show it, e.g. 02-retry-before.png>)
```

`yes` names the captures that show the bug. `no` says what you tried and what the base did instead. `unclear` says which step could not be done or what differed from the report (another account state, a timing you could not force). A `no` or `unclear` stays in the report and the PR as it is: do not swap in a different scenario that happens to show something, and do not call the after captures proof of a fix.

A change to the framework config, middleware, an env var or a dependency needs a server restart between before and after; ask before restarting a server the user started. An unattended run that may not restart the server captures after-only and says why; for a bug fix that makes `Reproduced: unclear (no before capture)`. If the PR already has before images, reuse them and say so; for a bug fix, `Reproduced` then names those images.

## Step 5 - Tell the user where the evidence is

Print, in chat:

```
Evidence (<class>) saved to <OUT>:
  01-<scenario>-after.png   <what it shows>
  02-<journey>-after.mp4    <duration; recording | slideshow of stills, not a recording; the pages it walks through, in order>
                            Errors since last capture: <none | <first line of each>>
  ...
  findings.json             <N issues outside the PR, or none>
Reproduced: <yes | no | unclear (<captures>) | ->
open <OUT>
```

Always absolute paths. Relative paths inside a worktree point at the wrong checkout.

## Step 6 - Put the captures in the PR's Screenshots / Videos section

If the section already holds uploaded images (`user-attachments` or `<img` tags), do not replace it: print the new rows and ask the user where they go.

Otherwise build the section from `assets/pr-screenshots-section.md.template`: `Evidence: <class>`, for a bug fix the `Reproduced:` line from Step 4 with the before captures it names, the capture settings line (viewport, theme, locale, env), then a Scenario / Before / After table whose cells reference the captures as `./NN-<scenario>-<before|after>.png`, then one line on what the class does not prove. Cells with no image get `-`. A video cell holds the bare reference `./NN-<scenario>-<before|after>.mp4` on its own line; after the upload, `scripts/place-videos.py` turns it into the video's URL, which GitHub renders as a player. The same `--body-file` and `--attach` flags work on `gh pr create`, so a PR opened after the captures can carry its evidence from its first body.

Upload with `gh pr edit --attach` (gh 2.103 or later). It puts each file on `github.com/user-attachments/assets/...` and rewrites every matching `![x](./file.png)` reference in the body. A bare `./file.mp4` line is not rewritten: `gh` appends the video's URL at the end of the body instead (gh 2.103.3), so the upload is followed by `scripts/place-videos.py`, which moves each URL into its cell after checking it against the file's size. Do not link `raw.githubusercontent.com` files: they break in a private repo and once the branch is deleted.

```bash
cd <OUT>
BACKUP="$(mktemp -d)/body-backup.md"; gh pr view <PR> --json body --jq .body > "$BACKUP"; echo "$BACKUP"
gh pr view <PR> --json body --jq .body > pr-body.md
# edit pr-body.md: replace from "### Screenshots / Videos" to the end with the new section
gh pr edit <PR> --body-file pr-body.md $(find . -maxdepth 1 \( -name '[0-9]*.png' -o -name '[0-9]*.mp4' \) | sort | sed 's|^|--attach |')   # this run's files only (Step 3 moved older ones aside)
gh pr view <PR> --json body --jq .body > pr-body.md
python3 -I <skill>/scripts/place-videos.py pr-body.md $(find . -maxdepth 1 -name '[0-9]*.mp4' | sort)   # same order as --attach; skip when there are no videos
gh pr edit <PR> --body-file pr-body.md
gh pr view <PR> --json body --jq .body | awk '/### Screenshots/,0' | grep -c "user-attachments"   # one per image and one per video
gh pr view <PR> --json body --jq .body | grep -nE '(\]\(|^)\./' || echo "no local paths left"
rm pr-body.md
```

Write each cell as Markdown with a blank line on both sides (`<td>\n\n![01-x-before](./01-x-before.png)\n\n</td>`): GitHub renders Markdown inside an HTML cell only with those lines. Build the `--attach` list with `find`, not a glob: in zsh a glob with no match aborts the substitution. If some uploads fail, `gh` still updates the PR and exits non-zero: re-run with only the missing files.

Ask before editing a PR you did not open.

## Step 7 - Leave a recipe when setup was needed

If `Setup` in Step 2 was anything but `none`, write `<recipes dir from the profile>/<ticket-lowercase>-<slug>.md` from `assets/recipe.md.template`: app, port and env, preconditions, env and server changes, route stubs or the local stub diff, the steps per scenario, the writes the flow can make, and the clean-up. Commit it on the PR's branch as its own commit (`docs(e2e): add <TICKET> web verification recipe`), after every stub and env change is reverted. If the profile names no recipes dir, ask before picking one.

If a scenario replays without a source stub, offer to turn it into a permanent e2e spec. Do not write the spec here.

## Output

End with: the verdict block with `Reproduced` filled in, the evidence folder and file list with each capture's `Errors since last capture:` line, the `findings.json` path and its `blocker` and `major` entries, `BLOCKED: <reason>` if a stop condition ended the run, whether the PR section was updated, the recipe path (or "no recipe needed"), and confirmation that stubs and env changes are reverted and `pw close` ran.
