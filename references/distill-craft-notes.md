---
sources:
  - https://distill.pub/2016/augmented-rnns/   (Olah & Carter)
  - https://distill.pub/2016/handwriting/      (Carter, Ha, Johnson, Olah)
  - https://distill.pub/2018/feature-wise-transformations/  (Dumoulin et al.)
date-read: 2026-07-04
tool: WebFetch full-article summaries + direct inspection of each page's HTML/JS source (figure components, workers, layout classes)
perspective: reverse-engineering the craft — narrative structure AND technical anatomy — ahead of writing our own steering-methods article
known_gaps:
  - Interactives read from source code, not exercised in a browser
  - Only 3 of ~50 Distill articles examined
---

# Distill craft notes: three articles, read and reverse-engineered

## Narrative structures observed

**Augmented RNNs (2016)** — *the earned unification*. Present four seemingly
separate architectures (NTM, attentional interfaces, adaptive computation
time, neural programmer), each motivated → mechanism → limitations; only then
reveal they share one trick: attention as a differentiable "focus everywhere,
just to different extents" operation. The reader derives the abstraction
instead of receiving it. Ends with a "Big Picture" reflection.

**Handwriting (2016)** — *observation before interpretation*. Show what the
model produces (live generation from your own strokes), then progressively
peel back: sampling temperature → possibility-space fan-out (50 concurrent
continuations) → per-cell activations → t-SNE-sorted cell clusters. Prose is
short (~2.5–3k words); interactives carry the explanatory load.

**Feature-wise transformations (2018)** — *simplest-thing-first survey*.
Motivating question (how to condition a network on context) → dumbest option
(concatenation) → conditional biasing → conditional scaling → general FiLM
form → survey of ~8 domains showing many published methods are the same
operation in disguise → analysis of learned parameters (γ-β scatter, t-SNE,
interpolation) → open questions. Math is introduced verbally before formal
notation. **Best skeleton for a methods-survey article** (e.g., steering
methods: concat-prompting → additive vectors → affine/gated edits → SAE
features → unify as "activation-space transformations").

## The three tiers of interactivity (and their costs)

| Tier | What | Where seen | Cost |
| --- | --- | --- | --- |
| 1. Hover-to-reveal | mouseover on hand-authored SVG exposes one extra dimension (attention weights per word, memory read/write) | Augmented RNNs (all interactives are this: `mouseover`/`mousemove`/`mouseout` on inline SVG + D3) | Low |
| 2. Parameter sliders on toy/precomputed data | γ/β sliders on a toy network; pan-zoom t-SNE | FiLM article | Medium |
| 3. Live model in browser | real LSTM in a Web Worker, ~1.6 MB weights (`model.min.js`), canvas drawing input, temperature control | Handwriting article | High |

Even flagship Distill articles use tier 3 **once**, where irreplaceable;
tier 1 is the workhorse. Nothing is interactive just because it can be.

## Technical anatomy

- **Stack:** D3 + hand-authored inline SVG; no charting framework. 2016-era
  articles use Polymer web components (`<figure-predict>` etc.) with a
  `dom-module` template + JS class per figure; 2018+ use the Distill
  template's custom elements (`<d-article>`, `<d-cite>`, `<d-footnote>`,
  `<d-bibliography>`, `<d-appendix>`).
- **Live inference pattern (handwriting):** main thread captures strokes on
  canvas → posts deltas to a Web Worker → worker holds model state
  (`Model.zero_state()`), runs prediction off the UI thread → posts
  coordinates back for canvas/SVG rendering. A "stage manager" plays/pauses
  figures as they enter/leave the viewport. Model weights embedded as JS.
- **Layout grid:** text sits in a readable column; figures opt into wider
  slots via classes `l-body` → `l-body-outset` → `l-page` → `l-screen`.
  FiLM article usage: 24× l-body, 16× l-body-outset, 3× l-page, 1× l-screen.
  Width escalation is meaningful: wider = more important/denser figure.
- **Rigor infrastructure:** `<d-cite>` inline citations (FiLM: 78 cites, 61
  bib entries), `<d-footnote>` for caveats, bibliography as embedded
  BibTeX/JSON, DOI per article, public reviews linked from the page
  (Distill's GitHub-based review process), appendix with acknowledgments +
  author contributions, code repos linked.

## Prose–visual integration rules (consistent across all three)

1. A figure appears immediately after (or interleaved with) the paragraph
   introducing its concept — never batched at the end.
2. Captions **add** information (1–3 sentences); they never merely label.
3. Prose sets up *why* the figure matters before it appears ("Let's examine
   a few simple options" → concatenation diagram).
4. Complex mechanisms get both a step-by-step prose walk-through *and* a
   diagram; the two are complementary, not redundant (Mayer's redundancy
   principle, avant la lettre).
5. Conversational-but-precise voice: first-person plural, analogies
   ("a human with a piece of paper is much smarter than a human without"),
   intuition before formalism, limitations stated plainly ("NTMs still
   can't add or multiply numbers").

## Sobering context

Each article was a multi-month, multi-person effort; Distill went on hiatus
(2021) partly over exactly this cost (see the editorial "Distill Hiatus").
Any imitation must consciously pick its tier per figure — see
[learnings.md](../learnings.md).
