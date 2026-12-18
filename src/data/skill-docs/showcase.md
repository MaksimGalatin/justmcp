---
name: showcase
description: Turn before/after evidence of an app change into one showcase - two phone frames (1920x1080) or, for a web app, two browser windows (2160x2160) side by side with red Before and green After pills and a title and short explanation of what changed on top. A change in motion becomes a video (a half-speed replay of the gesture, kept at the recording's real 60 fps, several scenarios joined with crossfades); a static change (layout, colour, copy, spacing) becomes a PNG of the same frame holding the two screenshots. Records the iOS simulator itself when there are no clips yet. Use when asked to "make a showcase video", "before/after video", "before/after image", "ảnh so sánh before after", "ghép before after", "gom before after vô một video", "làm video so sánh", "video demo cho PR/Slack", "web showcase video", or after pr-web-verify (or any other capture step) produced clips or screenshots that should be shown side by side. For capturing evidence for a PR's screenshot table use pr-web-verify; this skill is about presenting it.
---

# Showcase video

Before and after sit side by side in two phone frames (or two browser windows for a web app), so the viewer compares one thing: what
changed. Scripts are in `scripts/` (ffmpeg, Python 3 with Pillow, macOS SF fonts).
`<skill>` below means this skill's folder. Work in the scratchpad; copy only the finished
videos and PNGs to where the user looks (for a PR, next to its other evidence, e.g.
`<repo>/screenshots/<TICKET>/showcase/`).

## 0. Video or image

Make a video only when the change is in motion: a gesture, a transition, an animation, timing.
When it is static (layout, colour, copy, spacing), a video of two still screens wastes the
viewer's time: make a PNG instead.

- **Moves**: steps 1-4 below.
- **Static**: step 1, then screenshots of the same screen on both sides (`xcrun simctl io <udid>
  screenshot before.png`, or a frame pulled from a take), then the still in step 4.
- **Both, across scenarios**: a video for each moving scenario, a PNG for each static one.
  `join.sh` only joins videos; send the PNGs next to it, one per scenario.

## Web app (browser frame)

`frame.py --frame browser` draws a 2160x2160 square: centred title, a subtitle that wraps to
two lines, two browser windows (three grey dots, no URL bar), and solid pills under them, red
Before and green After. The same `compose.sh` and `still.sh` fill it; everything else below holds.

- **Clips**: pr-web-verify's recordings at 1440x900, which fill the 902x564 screen exactly
  (both 16:10). Trim each to start just before the change (`ffmpeg -ss <s> -i in.mp4 ... out.mp4`).
- **Masked personal data** (a phone number or email in the header) is blurred before composing:
  `[0:v]split[a][b];[b]crop=W:H:X:Y,boxblur=10:3[bl];[a][bl]overlay=X:Y:enable='between(t,T0,T1)'`.
- **Keep the frame plain.** A review cut a timeline rail, a playhead, a header-change counter, a
  URL bar, an eyebrow line and a footer note as clutter: two windows side by side already show
  the change. Do not add them back.
- A phone and a browser scenario have different canvas sizes, so `join.sh` cannot crossfade
  them: send them as separate videos.

## 1. Write the caption first

Before touching video, write what the viewer should notice, from the user's side of the screen:

- **Title**: what the person does, 3-7 words ("Swipe to close the in-app browser";
  in Vietnamese "Vuốt để đóng trang web trong app").
- **Subtitle**: one line, how after differs from before, in what the eye sees ("The page flies
  off at the speed of the swipe and the backdrop fades with it, instead of staying grey then
  cutting out").

Write it in the user's language. No code words (spring, velocity, rubber band, worklet). If the
subtitle cannot say what changed in one line, the clip shows more than one change: split it
into two scenarios. Max ~90 characters, or it runs off the 1920 frame. Show the caption to the
user only when it was not obvious from the conversation.

## 2. Get the clips

Reuse clips that exist (pr-web-verify output, a device capture, the user's recordings). Otherwise record:

```bash
<skill>/scripts/record.sh start <udid> before.mp4   # waits 3 s for the recorder to warm up
# drive the gesture, then
<skill>/scripts/record.sh stop before.mp4           # prints duration,size; fails if unplayable
```

Rules for a fair comparison:

- **Same gesture on both sides.** Drive it with a scripted touch path (in Claude Code, the iOS
  Simulator tool's `touch_path`) and reuse the exact same points and `dt_ms` for before and after.
  `agent-device pan` only drags in a straight line at a fixed speed: fine for a scroll, useless
  for a throw or a drag that changes direction.
- **Same device, same app state, same starting screen.** Before is the base branch, after is the
  change, swapped in the same checkout. If the bundler does not pick up the swap (Metro does
  not watch a git worktree, for one), restart it after every swap.
- **Record a flick and a slow drag as separate takes.** A simulator drag held still before
  release can carry stale velocity into the next gesture.
- Never commit a stub you added to make a screen reachable; grep for it when done.

## 3. Cut each clip

Find when the gesture happens, then cut. Live tickers and carousels also move, so crop to the
region of the gesture:

```bash
<skill>/scripts/find-motion.sh after.mp4 1:0.4:0:0.5    # bursts as start-end seconds
<skill>/scripts/clip.sh after-cut.mp4 after.mp4:2.0:1.5 after.mp4:2.2:0.9:slow
```

Each segment is `file:start:duration[:slow]`. The usual cut: ~1 s before the finger lands,
the gesture at full speed, then the same gesture again at 0.5x (`:slow`). `clip.sh` prints
where the slow part sits (`slow 2.50-6.10`); always pass that to `compose.sh`: it shows a yellow
"Slow motion 0.5×" pill between the screens for exactly that span, so the viewer knows the
replay is slowed and the app is not lagging. Write the label in the caption's language with
`frame.py --slowmo-label` ("Quay chậm 0.5×"). Cut before and after
with the same segment lengths so both sides replay in step.

## Frame rate

The output is 60 fps end to end, because how smooth a gesture is is the thing being shown.

- simctl records variable frame rate: each rendered frame plus a near-duplicate ~3 ms later, so
  it looks like ~100-120 fps but holds ~60 distinct frames a second while something moves. Cut
  from the raw take, never from a clip someone already resampled to 30 fps.
- `clip.sh` slows first, then resamples to 60, so every real frame survives. Resampling to 30
  first (what the first version did) and then slowing 4x left 7.5 frames a second: a stutter
  that looks like the app's fault.
- Slow motion is 0.5x on purpose: 60 real frames stretch to 30 a second. 0.25x gives 15, which
  stutters; frame interpolation (`minterpolate`) fills the gap with warped, doubled UI text.
- To check, count frames that change during the gesture:
  `ffmpeg -ss <t> -t <dur> -i clip.mp4 -vf "tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-" -f null -`
  and count YAVG above ~0.02.
- The simulator's frame rate says nothing about the device's. A dropped frame on a real phone,
  or a 120 Hz ProMotion screen, needs a device recording; say so if the video is the only proof.

## 4. Compose and check

```bash
python3 -I <skill>/scripts/frame.py work-1 --title "..." --subtitle "..."   # omit both: no caption, bigger phones
<skill>/scripts/compose.sh work-1 before-cut.mp4 after-cut.mp4 01-compare.mp4 2.50-6.10
<skill>/scripts/join.sh showcase.mp4 01-compare.mp4 02-compare.mp4   # several scenarios, crossfaded
```

One `work-N` folder per scenario (each has its own caption). The shorter clip holds its last
frame; the video ends 1.2 s after the longer one.

For a static scenario, same `frame.py` call, then:

```bash
<skill>/scripts/still.sh work-2 before.png after.png 02-compare.png
```

Screenshots are stretched to the screen box like the video is; an iPhone screenshot's aspect is
within 0.2% of it, so nothing visibly distorts. Other aspects (iPad, Android) need a crop first.

**Read the output back** before sending: pull a frame from the middle of the slow part
(`ffmpeg -ss <t> -i 01-compare.mp4 -frames:v 1 f.png`) and look at it. Check the caption's
diacritics, that nothing overlaps the phones or the slow-motion tag, and that the two sides
show the same moment. For a PNG, open it and check the same, plus
that the screenshot meets the bezel with no gap. Then send with SendUserFile (`display: render`):
the joined video first, then one per scenario, then the PNGs.

## Traps that already cost a round

- The Next dev "Rendering" badge sits in a web recording's bottom-left corner. To crop it out,
  keep the crop 16:10 or `compose.sh` stretches the picture into the 902x564 screen.

- agent-device's recorder wrote files with no moov atom (unplayable), and its stop errored on
  process ownership. `record.sh` uses `simctl io recordVideo` and stops it with SIGINT: SIGTERM
  also leaves the file unplayable.
- A gesture sent in the first ~2 s of a recording is missing from the file; `record.sh start`
  waits 3 s.
- simctl and agent-device fail inside a sandboxed agent shell (Claude Code's Bash sandbox, for
  one); run them with the sandbox off.
- Many ffmpeg builds (Homebrew's default among them) ship without `drawtext`, so all text is
  drawn by `frame.py` with Pillow. Run it with `python3 -I`.
- Remotion was tried and dropped: a heavy install for a layout that two PNG layers and one
  ffmpeg call already produce.
