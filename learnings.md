# Learnings: how to make a good interactive article

Distilled, actionable principles. Sources: [Hohman et al. 2020
review](references/2020-hohman-communicating-with-interactive-articles.md),
[craft notes on three Distill articles](references/distill-craft-notes.md),
and the [example gallery](references/interactive-article-examples.md).
Update this file as new references come in; keep it opinionated.

## Principles

1. **Narrative is engineered, not decorated.** Pick a structure on purpose:
   - *earned unification* (Augmented RNNs): survey variants, then reveal the
     shared mechanism;
   - *observation before interpretation* (Handwriting): show behavior first,
     explain second;
   - *simplest-thing-first* (FiLM): dumbest baseline → refinements → general
     form → reinterpret the literature through the new lens.

2. **Interaction must be load-bearing.** "Not everything needs to be
   interactive" (Hohman et al.). Readers *do* use interactivity when it is
   core to the message — the famous NYT "nobody clicks" anecdote is
   contradicted by later research. Test per figure: which of the five
   affordances does this serve?
   1. connecting people and data (engagement/empathy)
   2. making systems playful (sandboxed exploration)
   3. prompting self-reflection (predict-then-reveal, quizzes)
   4. personalizing reading (reader's own input drives content)
   5. reducing cognitive load (details-on-demand, annotated math)
   If none: make it a static figure.

3. **Use the cheapest tier that does the job.** Tier 1 hover-to-reveal on
   hand-authored SVG is the Distill workhorse; tier 2 sliders over
   precomputed data when the reader should sweep a parameter; tier 3 live
   in-browser model at most once, only where irreplaceable. (Handwriting
   used tier 3 once; Augmented RNNs is entirely tier 1.)

4. **Prose–visual integration rules:** figure adjacent to its concept;
   captions add information; prose motivates the figure before it appears;
   mechanism = prose walk-through + diagram, complementary not redundant;
   intuition before formalism.

5. **Rigor is structural, not tonal.** Cite at the point of claim; footnotes
   for caveats; state limitations plainly; link code and data; make the
   article citable (DOI or at least stable versioned URL). Conversational
   voice and rigor are compatible — that combination *is* the Distill house
   style.

6. **Design for decay.** Interactive articles rot faster than static ones.
   Self-contained assets, no CDN dependencies you don't control, pinned
   versions, archive copy (Parametric Press ships WARC downloads).

7. **Budget honestly.** An interactive article is "closer to building a
   website than writing a blog post" and flagship ones took teams months.
   Scope = a small number of load-bearing interactives + static figures
   everywhere else. Skills needed span writing/design/code — plan for
   iteration and feedback like any skill (Parametric Press's 4-month
   author-editor collaboration).

8. **Accessibility and mobile are part of the medium.** Wide figures must
   degrade; interactions need keyboard/touch paths; provide static
   fallbacks. Interactivity worsens the accessibility baseline unless you
   spend effort recovering it.

9. **Cheap wins to steal:**
   - predict-before-reveal ("You Draw It") — trivial to build, strong
     self-explanation effect;
   - unit visualizations (one mark = one sample/prompt) for empathy and
     concreteness;
   - colorized/annotated equations linking notation to prose;
   - details-on-demand tooltips instead of denser figures;
   - layout width as emphasis (Distill's l-body → l-screen ladder).

## Tooling stance (as of 2026-07)

- **Rendering:** D3 + hand-authored SVG remains the Distill workhorse; the
  Distill template's web components (`d-cite`, `d-footnote`,
  `d-bibliography`, layout classes) solve the rigor scaffolding for free.
  Svelte is a modern alternative for figure components.
- **Authoring:** Idyll (markup → interactive doc), Observable (notebooks),
  Apparatus (no-code dynamic diagrams). All reduce tedium; none encode the
  design principles — those stay on the author.
- **Data-driven over model-driven:** precompute experiment artifacts to
  JSON and drive figures from them (tier 1–2). Reserve in-browser inference
  (tier 3) for the rare figure where live behavior is the message.

## Anti-patterns

- Interactivity as ornament (fails the affordance test).
- Batching figures away from their concepts; captions that only label.
- Formalism before intuition; unified abstraction stated upfront instead of
  earned.
- External CDN dependencies and unversioned assets (archival rot).
- Claiming pedagogy works without citing — the empirical evaluation of
  interactive articles is thin; cite the underlying theory (Mayer, Chi,
  Roediger & Karpicke, Shneiderman) rather than asserting effectiveness.
