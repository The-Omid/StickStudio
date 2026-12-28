# Attached Sample Prompt — Detailed Scenario + Production Prompt

This is a worked pattern for writing a great scenario and a production prompt for StickStudio. Copy/adapt the structure; replace all content with the user's own material. Never add facts or on-screen text the user did not ask for.

## Part A — Sample detailed scenario (what the film is)

**Title:** One Small Step  
**Mode:** Dialogue (speech bubbles only; no captions or pop-ups)  
**Language:** English  
**Theme:** midnight-glass  
**Length:** ~22 s (2 scenes)  
**Cast:** Alex (lead, soft-spoken, stuck), Sam (support, calm friend)  
**Setting 1:** Park at morning — bench, lamp post, tree, clouds, sun (simple readable environment).  
**Setting 2:** Office/computer nook — desk, monitor, keyboard, chair, cup, window (the monitor is clearly visible; Alex works with it).  
**Story:** Alex sits in a park bench shadow, shoulders dropped, grief expression. Sam arrives from the right. Their dialogue is short, alternating minimal speech boxes:
1. Alex: “I feel stuck today. Everything seems too big.” (grief → reflective)
2. Sam: “Take a breath. We only need one small step.” (gentle point, hopeful)
3. Alex: “You are right. Let us walk to the bench and start.” (smile, stands, walks)
They walk to the bench; Alex's posture opens. Cut to the office nook: Alex types with focus, then cheers as an idea lands. A requested pop-styled overlay reads “ONE STEP AT A TIME” (large, outlined, centered high, never touching head or captions). A framed photo of the park appears on the right with a slow ken-burns push and a soft caption-free label. The scene ends on a calm smile.  
**On-screen text requested:** only the three dialogue bubbles + one large pop-styled line + small image label “Morning”. No subtitles, no cards.  
**Visual language & camera:** flat cinematic gradients, cyan/amber accents, readable silhouettes, motion every ~2 s (enter, grieve, reach, point, nod, walk, type, cheer). Camera: open wide on the park, move to a two-shot for the exchange, close-up on Sam's encouraging line, close-up on Alex's answer; then wide for the request pop line, and medium/close-up on Alex at the desk with a face reaction on the cheer.

## Part B — Production prompt (copy into the agent)

```text
Create a 9:16 StickStudio video with sound (no human voice) titled “One Small Step” using a DirectorScript (agent-composed scenes). Follow the core rule: do not invent any facts, quotes, captions, pop-ups or extra text; every on-screen character of text must be the dialogue, the one pop line, and the image label below.

Inputs and controls
- Mode: dialogue. On-screen text: speech bubbles only, plus one requested pop-style line and one image label. No captions, no cards, no titles.
- Language: English. Theme: midnight-glass. Length: about 22 seconds across 2 scenes.
- Cast: Alex (lead, expressive, height 360) and Sam (support, height 345).
- Scenes:
  1) setting “park” (auto environment: bench, lamp post, trees, clouds, sun), 11s. Actors at x=560 (Alex, facing right) and x=1340 (Sam, facing left). Alex enters left, Sam enters right. Actions: Alex `grieve` at 1.4–3.0, then `smile` at 9.5; Sam `point` toward Alex at 4.2, `nod` at 5.0. Dialogue as minimal cut-corner speech boxes (tail above the head, never covering it) with these exact lines and readable durations:
     - Alex at 1.5: “I feel stuck today. Everything seems too big.” (2.8s)
     - Sam at 4.6: “Take a breath. We only need one small step.” (3.2s)
     - Alex at 8.1: “You are right. Let us walk to the bench and start.” (2.6s)
     Add subtle movement between lines so the picture changes at least every 2s; keep bubbles clear of actors and each other.
  2) setting “office” (desk, monitor, keyboard, chair, cup, window, plant), 11s. Alex at x=700 faces right. Actions: enter left, `type` at 1.4–3.4, `think` at 3.8, `cheer` at 5.6–7.0, then settle `smile`. Add one requested popText “ONE STEP AT A TIME” at 0.6 for 2.2s, large centered top area, and one image item using the local asset `assets/sample-morning.png` (import it into the project) at 6.2 for 3.2s on the right side above the caption band, `frame: "polaroid"`, `shape: "rounded"`, `kenBurns: {zoomTo: 1.12, panX: 0.05}`, `filter: {saturate: 0.85}`, `label: "Morning"`. Keep all overlap-free.
- Camera shots: wide at 0; two-shot at 1.5; close-up on Sam at 4.1; close-up on Alex at 7.4 (move ~1.1–1.3 s each, smooth speed-validated); office scene wide at 0 then medium on Alex at 2.7. No heavy effects. Transitions: fade.
- Use only valid StickStudio actions/expressions/props. Validate with the normal gates; if anything fails, fix minimally without adding text or removing requested content.
- Deliver: project `one-small-step`, a 20s preview rendered with `compose`/`preview` (preset ultrafast), storyboard, review packet, and report validation status honestly. Do not claim visual approval; ask me to watch the preview.
```

## Why this prompt works
- It fixes the **mode and allowed text** up front, so nothing appears unasked.
- It gives **exact dialogue lines** and speaker order, not vague topic prose.
- It names **settings and simple props** (`park`, `office`) so the environment is readable without high detail.
- It schedules **emotions and causal actions** with timings, matching the shared scene tools.
- It requests the **one pop text** and **one image treatment** explicitly with placement guidance, so the layout resolver can keep them collision-free.
- It specifies **deliverables and verification**, and keeps the honesty rule (no fabricated approval).

## Persian variant hints (for a second language)
When producing Persian content: set `"locale": "fa"`, write dialogue/captions exactly as supplied with Persian punctuation (`، ؛ ؟ .`) and Persian digits; keep mixed English words/numbers intact; mirror staging (lead at x≈1360 facing -1, partner x≈980); the bidi renderer keeps punctuation at sentence ends. Add bubbles/captions only if requested.
