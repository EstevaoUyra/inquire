---
name: derive-figure
description: Create or revise a figure, diagram, or visual explainer for a post by transforming an indexed Distill exemplar, then verifying by classified visual diff. Use for ANY figure work in posts this repo's tooling serves — new figures, redesigns, critique of existing ones, or "this image is bad" complaints — even when the request doesn't say "derive" or mention references.
---

# derive-figure

A figure is not designed; it is an **exemplar transformed by content**.
Distill's figures are excellent and CC-BY licensed. Deriving from them is
how we inherit craft we don't yet have — and every failure this repo has
recorded came from an agent trusting its own taste instead.

**The three-sources rule.** Every visual decision in the finished figure —
stroke width, marker, where color lives, text placement — traces to one of:

1. **The exemplar** — the default; inherited unchanged.
2. **The content** — the subject forces a change (a stage the exemplar
   lacks, a different number of elements, a different operation).
3. **The post's tokens** — hue *meanings* only, defined in the post's own
   CSS (e.g. steering-basics: blue = model's stream, orange = what we add,
   gray = contrast-pair negative). Tokens recolor; they never change
   weights, sizes, or saturation conventions. Distinctions like read vs.
   write ride on color, as the exemplars do — dashed strokes are reserved
   for hairline annotation leaders (text → diagram), never data connectors
   (Distill uses dash for nothing else).

Nothing else is a source — not your taste, not generic conventions, and
not the post's *existing* figures (they are what's being replaced). A
visual property with no traceable source is **drift**.

## 1. Pick exemplars by what they teach

State the teaching goal in one sentence ("the reader must see that layers
edit a running vector"). Don't decide what the figure should look like —
the *how* is what exemplars are for. The two failure modes here: inventing
a layout before looking, and picking an exemplar that ratifies a layout
you already want ("I need a big box in the center → find one").

Search the index — `/Users/estevaouyra/dev/inquire/references/figures/README.md`
— for exemplars that teach **semantically similar things** (internal
functioning of a network, a belief updated by evidence, a recipe with
intermediate state, behavior across a sweep). Read the closest candidates'
PNG *and* SVG — the code is the reference — and let the winner propose
the how.

A figure may combine **multiple exemplars**: one for the construction,
others for specific devices (a fan of curves, a side-input lane). Lift
each device from its own source's code, including the proportions that
make it work — a fan needs the vertical room its source gives it; a
device transplanted into a layout where it can't perform is drift even if
every stroke width matches.

If an honest search finds no semantic fit — check the wider Distill
catalog too, and index anything good you find (see Growing the index) —
fall back to **syntax mode**: use the closest exemplar as visual language
only, and declare that in the derivation map and ledger. Syntax mode is
legitimate; reaching for it before searching is not.

## 2. Understand, then transform the source

Articulate in two or three sentences **how the exemplar teaches**: what it
shows, and what job each major element does. (Why does rnn_write_detail
draw the vector after every op? What does saturation encode in
rnn_attentional_01?) Changes made without this understanding are where bad
figures come from; changes made with it are the whole point.

Then copy the exemplar's SVG into scratch and **edit it toward your
content**. Don't draw a fresh SVG "inspired by" it — inheritance is what
makes the derivation real, and it makes attribution true by construction.
(Screenshot-only exemplar? Measure its properties — stroke widths, marker
and font sizes, where color lives — and clone them explicitly.)

The diff is not supposed to be small; it is supposed to be **understood**.
Add stages, restructure, drop what your content doesn't need — freely —
under two conditions:

- each change serves something you articulated ("our recipe has a stage
  the exemplar lacks");
- each addition is written in the exemplar's visual language — the test
  is that the exemplar's author could mistake your additions for theirs.

Keep a short **derivation map** as you go: exemplar element → your element
(kept / remapped / dropped / added) and the purpose of each change. If the
content is too much for one figure, use a staged pair (simple → complete),
as the exemplar sets themselves do.

**Where words go.** Explanation is annotation *inside* the figure,
anchored at what it describes — side-notes, margin steps, dotted leaders.
The exemplars are text-rich; their text placement is part of what you
inherit. No `<figcaption>`: citations belong in prose, a schematic
disclaimer becomes a small gray in-figure note, and attribution is
handled later in batch (step 4), never written into the post.

## 3. Iterate in code; verify with two looks

The visual language travels in the code you inherited, so don't render
and stare after every tweak — vision is a gate, not a loop. Two looks:

1. **Understanding look** — the exemplar, when choosing it (step 1).
2. **Final diff look** — after installing in the post: composite the
   exemplar and the installed figure (rendered from the live post at post
   width) side by side in one image, and read it once. In that look:
   - List visible differences. Classify each: content-driven (serves an
     articulated purpose, in the exemplar's language) / token-required
     (hue meaning) / **drift** (no articulable purpose, or foreign
     vocabulary — a fat arrow in a thin-wire dialect). Fix all drift;
     content-driven changes stay however large.
   - Catch layout bugs: collisions, clipping, overflow, strays.

**Connectors are generated, never hand-drawn.** Every line or arrow that
connects things goes through the figlines tool
(`node /Users/estevaouyra/dev/inquire/server/figlines.js`): declare nodes,
corridors (shared highways), and connector intents in a spec (from/to,
depart/arrive directions, via), `gen` computes the paths, and the spec is
embedded in the figure as
`<script type="application/json" data-figlines>…</script>` with paths
carrying `data-conn` ids, so the reader can retune them live in the
browser. The default construction is **ortho** — straight H/V runs joined
by small arcs, wires that travel together riding one corridor as parallel
lanes — because that is Distill's own wiring dialect (read the Adaptive
Computation Time figures' SVG: not one connector is a bézier). A smooth
curve is the exception, opted into per figure or per connector with
`"style": "curve"`, for a device an exemplar genuinely draws curved (e.g.
an attention fan). Hand-placed control points are how every condemned
figure got its lines. The gate: `figlines.js lint <file> [figId]` must
pass with **zero violations** before a figure ships or is suggested — it
checks what vision can't reliably see: grazing entries, hand-drawn curves
sneaking into ortho figures, wires piercing or touching unrelated nodes,
sagging arcs, grazing crossings, wiggles. Warnings are advisory;
violations are not negotiable. The module header documents the spec
format.

Render mid-way only for genuinely layout-risky changes. Before the final
look, run the **reader pass** in your head: what does this figure teach
someone who knows nothing? Which nouns does it assume (a "feature", a
"direction"), and are they grounded in the figure or adjacent prose?
Published sources only — schematics say they're schematic.

If the installed figure still reads worse than the exemplar after a
couple of fixes, the exemplar choice was wrong — return to step 1.

Rendering recipe (macOS):
```
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless \
  --disable-gpu --screenshot=out.png --window-size=960,700 \
  --hide-scrollbars <file-or-url>
```
Add `--timeout=8000` for pages holding a connection open (e.g. the live
post's SSE) — otherwise the screenshot never fires; a failed screenshot
is not a pass.

## 4. Bookkeep

Append one row to
`/Users/estevaouyra/dev/inquire/references/figures/ATTRIBUTIONS.md`:
`| <post> | <figure id> | <exemplar(s)> | <license> | <verified> |` —
noting syntax-mode use, and honestly flagging if late edits drifted far
from the source. Attribution text is added to the post later in one batch
pass; never write "adapted from…" into the post yourself. Never derive
from a figure whose source caption marks it as reused from another
publication.

## 5. Promote (occasionally)

When the user judges one of our figures very good, add it to the index:
SVG + rendered PNG into `references/figures/ours/`, entry in the README
(description, archetype, reuse-for). The index should drift toward our
own work over time.

## Growing the index

When indexing a new exemplar: check the post's license footer AND the
figure's own caption for reuse notes; download the SVG source (or
screenshot + cite the renderer code); render a PNG preview; look at it
with vision and describe what you actually see (what it shows, what it
teaches, what to reuse); file under `references/figures/<source-slug>/`.
Stage as `ENTRIES.md` in that directory when working concurrently; the
router merges into the README.
