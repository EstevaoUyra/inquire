# Entries — distill-2016-misread-tsne/

Point-cloud figures from "How to Use t-SNE Effectively" (Wattenberg, Viégas
& Johnson). These fill the index's 2-D-geometry gap: the augmented-rnns set
is wiring diagrams and the bayesian-optimization set is 1-D function plots;
these are the *points-in-a-2-D-space* archetypes — colored clusters of dots
on a clean white ground — to derive from when a figure must show a vector
space, an embedding, clusters, or directions between points.

## License and attribution

**CC-BY 2.0** (Wattenberg, Viégas & Johnson, "How to Use t-SNE
Effectively", Distill, 2016, DOI 10.23915/distill.00002; source:
https://github.com/distillpub/post--misread-tsne). The post's footer:
"Diagrams and text are licensed under Creative Commons Attribution CC-BY
2.0 … unless noted otherwise", with reused-from-elsewhere figures marked by
a caption note — none of the figures indexed below carry such a note. Every
derived figure's caption must attribute, e.g. "Figure conventions adapted
from Wattenberg, Viégas & Johnson (2016), CC-BY 2.0."

Note: the post's figures are canvas-rendered by JS (no authored SVG
exists). The PNGs here are the repo's own static renders from
`public/assets/`; the *conventions* are the reference — dot size, two-hue
cluster coding, no chartjunk.

## Entries

### figure_01_original — two labeled clusters in a 2-D space
[PNG](figure_01_original.png) ·
[section](https://distill.pub/2016/misread-tsne/)
Two compact clusters of ~35 small filled dots each (blue left, orange
right), well separated on a plain white ground; no axes, frame, or legend —
color alone carries class identity, spatial position alone carries
geometry. **Archetype:** classes as colored point clouds in a 2-D
embedding/activation space. **Reuse for:** any "activations of two
conditions occupy different regions" picture — contrast-pair activations,
probe training sets, cluster separation before/after an intervention.

### figure_01_03 — the same two clusters, transformed
[PNG](figure_01_03.png) ·
[section](https://distill.pub/2016/misread-tsne/)
The two-cluster dataset after t-SNE (perplexity 30): same two colored
clouds, tighter and repositioned. Read together with figure_01_original as
a before/after pair. **Archetype:** the same labeled point set drawn twice
under a transformation. **Reuse for:** before/after panels of a
representation-space intervention.

### figure_02_original — clusters of unequal size
[PNG](figure_02_original.png) ·
[section](https://distill.pub/2016/misread-tsne/)
Two clusters where one cloud is visibly denser/larger than the other; the
size difference is the message. **Archetype:** point clouds whose relative
extent encodes a property. **Reuse for:** figures where within-class spread
(variance) matters, e.g. mean-difference vs single-pair noise.

### figure_04_original — three clusters in a row
[PNG](figure_04_original.png) ·
[section](https://distill.pub/2016/misread-tsne/)
Three small equidistant clusters (blue, orange, green) along a line —
repetition of the cluster motif with a third hue. **Archetype:** several
classes as colored clouds with meaningful between-cluster distances.
**Reuse for:** multi-class geometry, more-than-two contrast conditions.

## Derived so far

- steering-basics `fig-geometry` and `fig-read-write` (Concepts as
  directions section, re-derived 2026-07-05): dot conventions measured and
  cloned from figure_01_original (r≈4.3px filled dots, hue-only class
  coding, plain white unframed ground — no grid); fig-read-write
  additionally inherits the figure_01_original → figure_01_03 pairing
  (the same point set drawn twice under an intervention). Thin-arrow
  vector language (1.25px strokes, small heads) from augmented-rnns
  rnn_memory. An earlier claim that these figures used
  bayesian-optimization grid framing was false and that framing is gone.
