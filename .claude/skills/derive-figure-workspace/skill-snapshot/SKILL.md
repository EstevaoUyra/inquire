---
name: derive-figure
description: Create or revise a figure for a post by transforming an indexed exemplar (Distill-quality), verifying fidelity by classified visual diff. Use whenever making a new figure, redesigning an existing one, or reviewing figure quality in any post this repo's tooling serves.
---

# derive-figure

A figure is not designed; it is an **exemplar transformed by content**.
Distill's figures are very good and CC-BY licensed; ours derive from them
(or from our own promoted figures) until the index says otherwise.

## The three-sources rule

Every visual decision in the finished figure — every stroke width, marker,
color placement, text position, repeated element — must trace to one of
exactly three sources:

1. **The exemplar** (the default: inherited, unchanged).
2. **The content** (the subject forces a change: different number of
   elements, a different operation, a stage the exemplar lacks).
3. **The post's semantic tokens** (hue *meanings* only — e.g.
   steering-basics: blue = model's stream, orange = what we add, gray =
   contrast-pair negative; dashed = read, solid = write. Tokens never
   change weights, sizes, or saturation conventions — those stay the
   exemplar's).

Nothing else is a source. Not your taste, not generic figure conventions,
not the post's *existing* figures (they are what's being replaced). A
visual property with no traceable source is **drift** — the root cause of
every figure failure this repo has recorded.

## Process

### 1. Pick the exemplar — by what it teaches

State your teaching goal in one sentence ("the reader must see that
layers edit a running vector"; "that averaging cancels pair-specific
noise"). Do NOT decide what the figure should look like yet — the *how*
is what the exemplar is for. Two failure modes live here: inventing a
layout before looking at references, and picking an exemplar to ratify a
layout you already want ("I want a big box in the center → find one with
a big box").

Search `/Users/estevaouyra/dev/inquire/references/figures/README.md` for
exemplars that teach **semantically similar things** — the internal
functioning of a network, a belief being updated by evidence, a recipe
with intermediate state, behavior across a parameter sweep. Read the
closest candidates (PNG and SVG — the code is the reference) and let the
winner propose the how.

One figure may draw on **multiple exemplars** — one contributing the
overall construction, another a specific device (a fan of curves, a
side-input lane, a cell-vector row). Name what each contributes in the
derivation map, and lift each device from *its* source's code rather than
redrawing it by eye — including the **proportions that make it work**
(the vertical room a fan needs to rise, where curves depart and arrive,
how tightly they bundle). A device transplanted into a layout where it
can't perform is drift, even if every stroke width matches.

If an honest semantic search comes up empty — search the wider Distill
catalog too, and index anything good you find — fall back to **syntax
mode**: pick the exemplar whose visual *language* fits best, use it as
language only, and say so explicitly in your derivation map and ledger
row. Syntax mode is legitimate; reaching for it before searching is not.

### 2. Understand, then transform its source

First, **articulate how the exemplar teaches** — two or three sentences:
what is it showing, and what job does each major element do? (Why does
rnn_write_detail draw the vector after every op? What does the dotted
divider separate? What does saturation encode in rnn_attentional_01?)
Changes made without this understanding are where bad figures come from;
changes made *with* it are the whole point.

Then copy the exemplar's SVG file into your scratch space and **edit it
toward your content**. Do not draw a fresh SVG "inspired by" it —
inheritance is what makes derivation real, and it makes attribution true
by construction. The diff is not supposed to be small; it is supposed to
be **understood**. Add boxes, add stages, restructure, drop what your
content doesn't need — freely — with two conditions:

- each change serves something you articulated ("our recipe has a stage
  the exemplar lacks", "our reader needs to see the clamp value enter");
- each addition is written in the exemplar's own visual language (its
  node shapes, wire weights, annotation style) — the test is that the
  exemplar's author could mistake your additions for their own.

Keep a short derivation map as you go: exemplar element → your element
(kept / remapped / dropped / added), with the purpose of each change.

- If the exemplar exists only as a screenshot (no SVG), measure its
  properties (stroke widths, marker size, font sizes, where color lives)
  and clone them explicitly into your file, noting them in the map.
- Remap hues per the post's tokens; inherit everything else.
- Explanation is annotation *inside* the figure, anchored at what it
  describes (side-notes, margin steps, dotted leaders) — the exemplars are
  text-rich, and their text placement is part of what you inherit. No
  `<figcaption>`: citations go in prose; a schematic disclaimer becomes a
  small gray in-figure note.
- If the content needs more than one exemplar can carry, use a staged
  pair (simple → complete), like the exemplar sets themselves do.

### 3. Iterate in code; verify with two looks

Because you transform the exemplar's source, the visual language travels
in the code — you do not need to render and stare after every tweak.
Vision is a **gate, not a loop**. Two looks are mandatory:

1. **Understanding look** (steps 1–2): the exemplar's PNG, when choosing
   it and articulating how it teaches.
2. **Final diff look**: install the figure in the post, then composite
   the exemplar + the figure **rendered from the live post at post width**
   (screenshot the section from the server; `--timeout=8000` if a
   connection holds the page open — a failed screenshot is not a pass)
   side by side in one image, and `Read` it once. In that one look:
   - list the visible differences; classify each as content-driven
     (serves an articulated purpose, speaks the exemplar's language) /
     token-required (hue meaning) / drift (no articulable purpose, or a
     foreign vocabulary — a fat arrow in a thin-wire dialect); fix drift.
     Content-driven changes stay, however large — the exemplar is the
     standard for *language*, not a cage for *structure*.
   - catch layout bugs: collisions, clipping, overflow, strays.

Render in between only when a change is genuinely layout-risky. Before
the final look, run the **reader pass** in your head: what does this
figure teach someone who knows nothing? Which nouns does it assume (a
"feature", a "direction"), and are they grounded nearby? Published
sources only — schematics say they're schematic.

If the installed figure reads worse than the exemplar after a couple of
fixes, the exemplar choice is wrong — return to step 1.

### 4. Bookkeep

Append one row to
`/Users/estevaouyra/dev/inquire/references/figures/ATTRIBUTIONS.md`:
`| <post> | <figure id> | <exemplar(s)> | <license> | <verified> |`.
Because you transformed the exemplar's source, the derivation is visible
by construction — but state honestly if late edits took the design far
from it. Attribution text in the post is added later, in one batch pass;
never write "adapted from…" into the post yourself. Never derive from a
figure whose source caption marks it as reused from another publication.

### 6. Promote (occasionally)

When the user judges one of our figures very good, add it to the index:
SVG + rendered PNG into `references/figures/ours/`, entry in the README
(description, archetype, reuse-for). The index should drift toward our
own work over time.

## Growing the index

When indexing a new exemplar: check the post's license footer AND the
figure's own caption for reuse notes; download the SVG source (or
screenshot + cite the renderer code); render a PNG preview; look at it
with vision and describe what you actually see (what it shows, archetype,
what to reuse); file under `references/figures/<source-slug>/`. Stage as
`ENTRIES.md` in that directory when working concurrently; the router
merges into the README.
