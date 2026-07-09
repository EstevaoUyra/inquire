# Figure index

Curated exemplar diagrams to **derive from** when making figures for our
posts — never design a diagram from scratch when an archetype here fits.
Used by the `derive-figure` skill (`.claude/skills/derive-figure/`).

Each entry: what the figure shows, the design archetype it embodies, what to
reuse, a link to its section in the source post, and local copies of the SVG
source (the code *is* the reference) plus a rendered PNG preview.

## License and attribution

Distill diagrams are CC-BY (version varies by post — see each source
section's License block; e.g. augmented-rnns and momentum are **CC-BY 2.0**,
feature-wise-transformations and bayesian-optimization are **CC-BY 4.0**).
Deriving is explicitly allowed. Attribution is handled in one batch pass
before a post ships, from the derivation ledger
([ATTRIBUTIONS.md](ATTRIBUTIONS.md)) — record every derivation there
truthfully; never write attribution text into a post yourself (see the
derive-figure skill, step 4). Per-source License blocks below may still
show the old caption-attribution phrasing; the ledger policy supersedes it.
Figures in Distill posts whose captions note they were *reused from other
sources* do NOT fall under these licenses — check the caption before
indexing anything new (this is why the NTM repeat-copy heatmap is absent
here).

Source sections below: 2016-augmented-rnns (wiring/dataflow diagrams),
2017-momentum (landscape/trajectory, regime and small-multiple plots),
2018-feature-wise-transformations (conditioning/modulation diagrams,
matrix-grid proofs-by-picture), 2020-bayesian-optimization (uncertainty
bands, belief/decision overlays, convergence races).

## Cross-source design principles

Each source section below has its own visual dialect — augmented-rnns'
rounded modules and lavender op-circles, FiLM's grayscale grids with a
blue/salmon two-lane system, momentum's and bayesian-optimization's
annotated plots. Derive your reference's dialect faithfully; none of them
is "the" Distill style. What does hold across all of them:

- **Annotation lives in the figure, not a caption**: Distill figures are
  often text-rich — short gray side-notes and margin steps aligned with
  what they describe, dotted leaders, labels pointing at places (see
  rnn_write_detail, rnn_read, the momentum widgets). Figcaptions are rare
  and hold attribution/citation notes, not explanation. The rule is
  *anchored* text, not less text.
- **Repetition is drawn literally**: three identical motifs beat one motif
  plus prose (rnn_basic_rnn, bilinear, phase-portrait-grid).
- **Emphasis by saturation**: when a structure repeats, one instance is
  drawn fully saturated and the rest faint — but every instance is drawn
  (rnn_attentional_01, rnn_adaptive_01).
- **One consistent semantic palette per post**, reused figure to figure
  (lavender ops / blue attention there; blue-vs-salmon lanes in FiLM) —
  which is why our figures map onto the target post's own tokens.
- **Staged reveal**: complex mechanisms get a simplified figure first and
  the complete version after (`rnn_adaptive_01/02`, `rnn_attentional_01/02`).
  Don't ask one figure to teach everything.

Dialect-specific (wiring diagrams, chiefly the augmented-rnns set):
**operations are nodes** (nothing computational happens "on a line"),
**arrows are wires** (one value, one destination, one small uniform
arrowhead — never a gesture or a label), **routing is orthogonal** with
gentle bends and bus-routed back-edges, **capsule panels group** without
being objects wires interact with, and legends give way to direct labels.
Plot dialects instead use bands, pins with leader lines, named regions,
and ordinary multi-series legends (see the bayesian-optimization set).

## Entries — distill-2016-augmented-rnns/

### rnn_basic_rnn — unrolled repetition
[SVG](distill-2016-augmented-rnns/rnn_basic_rnn.svg) ·
[PNG](distill-2016-augmented-rnns/rnn_basic_rnn.png) ·
[section](https://distill.pub/2016/augmented-rnns/)
A row of identical "A" cells on one gray capsule, chained left→right, each
with a small input arrow from below (x_i) and output arrow down (y_i);
staged labels above ("One cell… can be used over… and over…").
**Archetype:** a module repeated across time/positions. **Reuse for:** token
positions, layer stacks, any "same thing, many times".

### rnn_read — many-to-one weighted read
[SVG](distill-2016-augmented-rnns/rnn_read.svg) ·
[PNG](distill-2016-augmented-rnns/rnn_read.png) ·
[section](https://distill.pub/2016/augmented-rnns/#neural-turing-machines)
Memory as a row of cells; an attention row above encodes per-cell weight as
blue square saturation; thin blue curves fan from *every* cell, converging
into a single output node; equation (r ← Σ aᵢMᵢ) sits beside the figure as
a side-note with a dotted leader. **Archetype:** weighted aggregation of
many sources into one value. **Reuse for:** attention reading earlier
positions, any weighted-sum read.

### rnn_write — one-to-many distributed write
[SVG](distill-2016-augmented-rnns/rnn_write.svg) ·
[PNG](distill-2016-augmented-rnns/rnn_write.png) ·
[section](https://distill.pub/2016/augmented-rnns/#neural-turing-machines)
Mirror of rnn_read: one write-value node at top fans out to every memory
cell; attention row shows per-cell write strength; "old memory" and "new
memory" rows show the state before/after, equation beside. **Archetype:**
one value distributed into many destinations with per-destination extent.
**Reuse for:** steering-vector addition (one vector written into the
stream), soft interventions.

### rnn_memory — persistent state edited across steps
[SVG](distill-2016-augmented-rnns/rnn_memory.svg) ·
[PNG](distill-2016-augmented-rnns/rnn_memory.png) ·
[section](https://distill.pub/2016/augmented-rnns/#neural-turing-machines)
Memory as an array of cells that each contain a small arrow (a *vector
drawn as a vector* — direction shows content changing across steps);
successive memory states left→right; lavender "write"/"read" pill nodes
between the network band and each state. **Archetype:** state that persists
and is incrementally edited — the closest existing archetype to the
residual stream itself. **Reuse for:** the stream as running sum; showing a
vector's direction change after steering.

### rnn_attentional_01 — every step attends to another sequence
[SVG](distill-2016-augmented-rnns/rnn_attentional_01.svg) ·
[PNG](distill-2016-augmented-rnns/rnn_attentional_01.png) ·
[section](https://distill.pub/2016/augmented-rnns/#attentional-interfaces)
Two module rows (A below, B above, each on its own capsule); under every B
cell a lavender ⊕ node; from *all* A cells a fan of thin curves into each
⊕ — one fan fully saturated, the other three faint. **Archetype:**
all-to-one attention repeated at every position, emphasis by saturation.
**Reuse for:** our attention-reads-earlier-positions figure — this is the
exemplar the residual-stream figure should have derived from.

### rnn_attentional_02 — zoom into the mechanism
[SVG](distill-2016-augmented-rnns/rnn_attentional_02.svg) ·
[PNG](distill-2016-augmented-rnns/rnn_attentional_02.png) ·
[section](https://distill.pub/2016/augmented-rnns/#attentional-interfaces)
The detail view paired with _01: per-item dot-product nodes (⊙), one
softmax pill spanning all columns, × nodes applying the weights, curves
converging into the ⊕ that feeds B; side-notes explain each stage.
**Archetype:** overview/detail figure pair; decomposing an aggregate
operation into node-level arithmetic. **Reuse for:** "how the contrast-pair
vector is computed" style mechanism zooms.

### rnn_adaptive_01 — variable inner loop, simplified
[SVG](distill-2016-augmented-rnns/rnn_adaptive_01.svg) ·
[PNG](distill-2016-augmented-rnns/rnn_adaptive_01.png) ·
[section](https://distill.pub/2016/augmented-rnns/#adaptive-computation-time)
Three gray panels (= three time steps), each holding a run of S cells whose
outputs curve into a ⊕ with saturation-weighted strands; δ start-bit node;
staged annotations above the first panel only. **Archetype:** an inner loop
of varying length inside each outer step; the simplified half of a staged
reveal. **Reuse for:** per-layer repetition inside a forward pass.

### rnn_adaptive_02 — the complete wiring diagram
[SVG](distill-2016-augmented-rnns/rnn_adaptive_02.svg) ·
[PNG](distill-2016-augmented-rnns/rnn_adaptive_02.png) ·
[section](https://distill.pub/2016/augmented-rnns/#adaptive-computation-time)
The full computation graph of one ACT time step: every operation a node
(σ, ×, −, >ε, constant 1, δ), every line a wire with one tiny uniform
arrowhead, orthogonal routing with soft bends, halting-probability plumbing
included, one background panel grouping the step. **Archetype:** "arrows
are wires" discipline at maximum fidelity; the complete half of a staged
reveal. **Reuse for:** any figure that must show exact dataflow.

### rnn_write_detail — operation pipeline as a vertical assembly line
[SVG](distill-2016-augmented-rnns/rnn_write_detail.svg) ·
[PNG](distill-2016-augmented-rnns/rnn_write_detail.png) ·
[section](https://distill.pub/2016/augmented-rnns/#neural-turing-machines)
The full NTM addressing mechanism, top to bottom: the memory row feeds a
"dot product" pill node, whose output row of similarity scores (blue = high
similarity, pink = high dissimilarity) feeds "softmax", then "interpolate",
then "convolve", then "sharpen", ending in the "new attention distribution"
— and the *intermediate vector state is drawn as a row of cells after every
single operation*, so nothing happens off-screen. A dotted vertical divider
separates a right-hand "RNN controller" lane whose inputs (query vector,
interpolation amount, shift filter) enter the pipeline sideways at exactly
the op that consumes them; the left margin carries one short prose step
("First, the controller gives a query vector and each memory entry is
scored for similarity with the query…") vertically aligned with its stage.
In the live post this is an interactive d3 widget
([rnn_write_detail.html](https://distill.pub/2016/augmented-rnns/assets/rnn_write_detail.html)
— drag the controller inputs and every downstream row recomputes); the SVG
is the complete static frame. **Archetype:** a multi-step recipe drawn as
an assembly line with visible intermediate state at every stage,
side-inputs entering from a visually separated controller lane, and
stage-aligned margin narration. **Reuse for:** any "recipe" figure —
extract-then-inject steering pipelines (ActAdd, CAA vector construction,
SAE encode→clamp→decode), showing what the vector looks like between steps.

## Entries — distill-2017-momentum/

### License

Diagrams and text are **CC-BY 2.0** (Goh, "Why Momentum Really Works",
Distill, 2017, DOI 10.23915/distill.00006; source:
https://github.com/distillpub/post--momentum). Derived figures' captions
must attribute, e.g. "Figure adapted from Goh (2017), CC-BY 2.0." The post's
footer notes that figures "reused from other sources" would carry a
"Figure from …" caption — **no figure in this post carries such a note**;
every figure below is original to the post and CC-BY.

All figures in this post are D3-rendered interactive widgets with **no
standalone SVG assets** — local copies are PNG screenshots of the live page,
and the code reference for each entry is the JS renderer in
https://github.com/distillpub/post--momentum (under `public/assets/`).

### banana-descent — optimization-landscape contours with trajectory
[source: public/assets/iterates.js + lib/contour_plot.js](https://github.com/distillpub/post--momentum/blob/master/public/assets/iterates.js) ·
[PNG](distill-2017-momentum/banana-descent.png) ·
[section](https://distill.pub/2017/momentum/#banana)
Hero figure: a long curved valley rendered as soft blue-gray filled contour
bands (darker toward the basin), with one orange gradient-descent path that
zig-zags violently down the steep wall, settles into small dotted steps
along the valley floor, and thickens into a smooth accelerating curve toward
a "Solution" pin; "Starting Point" (drag handle) and "Optimum" are labeled
with small circle-pins and leader lines. Below the plot, two labeled sliders
(Step-size α, Momentum β) with current values in bold, and the caption text
sits to their right as a third column. **Archetype:** trajectory over a
contour landscape, annotated by circle-pins with leader lines; slider panel
docked under the figure. **Reuse for:** any optimization/dynamics story —
loss landscape with training path, steering a state through a space,
before/after of a hyperparameter change.

### milestones-eigenspace — error decomposed into stacked per-component series
[source: public/assets/milestones.js](https://github.com/distillpub/post--momentum/blob/master/public/assets/milestones.js) ·
[PNG](distill-2017-momentum/milestones-eigenspace.png) ·
[section](https://distill.pub/2017/momentum/#milestones_gd)
A stem plot of loss f(w^k)−f(w*) vs iteration where each stem is a stack of
three colored segments (pale pink, mid pink, magenta = eigenvalues 0.01,
0.1, 1), so one curve visibly decomposes into three component errors dying
at different rates; below the axis, three horizontal "milestone" bars show
how many iterations each component needs, with thin vertical arrows tying
bar ends to the points on the curve where each component converges. A
step-size slider sits top-right with an "Optimal Step-size" tick; side-notes
in the left margin. **Archetype:** one aggregate quantity literally drawn as
a stack of its components, plus per-component progress bars aligned to the
same axis. **Reuse for:** loss decomposition, per-frequency or per-layer
convergence, anything where "the total is a sum of parts that behave
differently".

### momentum2d-convergence-regions — annotated parameter-space heatmap with regime thumbnails
[source: public/assets/momentum.js](https://github.com/distillpub/post--momentum/blob/master/public/assets/momentum.js) ·
[PNG](distill-2017-momentum/momentum2d-convergence-regions.png) ·
[section](https://distill.pub/2017/momentum/#momentum2D)
A 2D heatmap of convergence rate over the (step-size α, momentum β)
parameter plane — yellow-green (fast) basin fading to deep blue, with a hard
black wedge for divergence — plus a horizontal colorbar legend top-right.
Five small circle-pins mark points in the plane; long thin leader lines drop
from each pin to a row of five thumbnail stem-plots below ("Ripples",
"Monotonic Decrease", "1-Step Convergence", "Monotonic Oscillations",
"Divergence"), each with a short caption explaining its regime. **Archetype:**
phase/regime diagram — continuous parameter space overlaid with discrete
regime labels, each regime illustrated by a small-multiple thumbnail linked
by leader lines. **Reuse for:** hyperparameter maps, stability regions,
any "what happens in each corner of this 2D space" figure.

### phase-portrait-grid — small-multiples grid over two swept parameters
[source: public/assets/phasediagram_description.js](https://github.com/distillpub/post--momentum/blob/master/public/assets/phasediagram_description.js) ·
[PNG](distill-2017-momentum/phase-portrait-grid.png) ·
[section](https://distill.pub/2017/momentum/#phasediagram0)
A 4×6 grid of tiny phase portraits (velocity vs position), columns sweeping
damping β = 1…0.8 and rows sweeping external force λ = 0…0.25; each cell
draws one particle trajectory as a dotted path colored on an orange→red
ramp (color = time), so circles, spirals and quick-collapse curves read at a
glance. Row/column headers are plain text with thin rules; the top-left
cell alone carries the "Initial point x=1, y=1" annotation; two gray
side-note blocks on the right explain what each axis of the sweep does.
**Archetype:** small-multiples matrix indexed by two parameters, with
axes-of-the-sweep explained in margin notes and one cell annotated as the
key. **Reuse for:** behavior across a 2D hyperparameter sweep, ablation
grids, "same system, different settings" panels.

### critical-damping — three-regime trichotomy keyed to a slider
[source: public/assets/phasediagram.js](https://github.com/distillpub/post--momentum/blob/master/public/assets/phasediagram.js) ·
[PNG](distill-2017-momentum/critical-damping.png) ·
[section](https://distill.pub/2017/momentum/#phasediagram1)
One horizontal Momentum-β slider axis (1.0 → 0.0) with three orange dots
marking chosen values; dashed leader lines drop from each dot to three
titled columns — "Underdamping", "Critical Damping", "Overdamping" — each
with a short paragraph and, below it, a phase-portrait trajectory: a big
never-settling spiral, a tight curve that lands exactly on a circled point
("reaches optimum" callout), and a stiff near-vertical drop. **Archetype:**
a continuum split into qualitative regimes — slider positions mapped by
leaders to labeled example columns (the "Goldilocks" three-panel).
**Reuse for:** too-little/just-right/too-much explanations: learning rates,
regularization strength, steering-coefficient sweeps.

### colorization-flow — process state + spectrum composite with shared slider
[source: public/assets/flow.js + graph.js](https://github.com/distillpub/post--momentum/blob/master/public/assets/flow.js) ·
[PNG](distill-2017-momentum/colorization-flow.png) ·
[section](https://distill.pub/2017/momentum/#flow)
Three stacked strips driven by one control: (top) a 2D (α, β) slider pad
with an "Optimal parameters" arrow annotation and a Weights colorbar;
(middle) the optimization state itself drawn as the problem — five grids of
nodes joined by thin bridges, each square colored by weight, with color
visibly diffusing from the left edge; (bottom) a "Step k" slider on a log
scale above a horizontal bar spectrum of per-eigenvalue progress, dark bars
(converged) at low indices shading to faint at high, with a vertical rule
marking the current step and a margin note on the Fourier-basis reading.
**Archetype:** composite dashboard — parameter control, the state rendered
in its native geometry, and its spectral/aggregate view, all synchronized.
**Reuse for:** showing what an iterative process does to the object itself
alongside a summary metric; activation heatmaps + per-component progress.

### rosenbrock-lightcone — iterate-space heatmap with annotated geometric regions
[source: public/assets/utils.js (geniterMomentum) + inline index.html](https://github.com/distillpub/post--momentum/blob/master/public/assets/utils.js) ·
[PNG](distill-2017-momentum/rosenbrock-lightcone.png) ·
[section](https://distill.pub/2017/momentum/#rosenViz)
Two side-by-side heatmaps ("Weights", "Error"), rows = iterations 0–50,
columns = the 25 coordinates of the Convex Rosenbrock problem, each with its
own colorbar; a stair-stepped black boundary outlines a yellow upper-right
triangle where iterates are exactly zero. Margin notes name the geometry:
the triangle is a "dead zone", the expanding region below it the "light
cone" of the iterate's influence; a 2D (α, β) slider pad with an "Optimal
parameters" arrow sits top-right. **Archetype:** space-time heatmap of an
algorithm's state with a geometric constraint region outlined and named on
the map. **Reuse for:** information-propagation limits (context windows,
receptive fields, causal masks), any "this region is structurally
unreachable" figure.

### stochastic-phases — one curve split into named phases with noise overlay
[source: public/assets/stochastic_milestones.js](https://github.com/distillpub/post--momentum/blob/master/public/assets/stochastic_milestones.js) ·
[PNG](distill-2017-momentum/stochastic-phases.png) ·
[section](https://distill.pub/2017/momentum/#stochastic)
Expected loss vs iteration under stochastic gradients: pale blue stems show
the deterministic + stochastic decomposition, small black dots overlay a
single noisy run, and a vertical rule splits the axis into "← Transient
phase | Fine-tuning phase →" labeled with inline arrows at the top. A 2D
(α, β) slider pad sits above right; margin side-notes explain the
decomposition and the black dots. **Archetype:** time series partitioned
into qualitative phases by a labeled divider, with expected value and noisy
realizations overlaid. **Reuse for:** training curves (memorization vs
generalization phases), any "regime change over time" plot with per-run
noise vs expectation.

## Entries — distill-2018-feature-wise-transformations/

Source post: Dumoulin, Perez, Schucher, Strub, de Vries, Courville & Bengio,
"Feature-wise transformations", Distill, 2018.

### License

Diagrams and text are **CC-BY 4.0** (Dumoulin et al., "Feature-wise
transformations", Distill, 2018, DOI 10.23915/distill.00011; source:
https://github.com/distillpub/post--feature-wise-transformations). Deriving is
explicitly allowed, but **every derived figure's caption must attribute**,
e.g. "Figure adapted from Dumoulin et al. (2018), CC-BY 4.0." The post's own
footer notes that figures *reused from other sources* (captioned "Figure
from …") do NOT fall under this license — none of the diagrams indexed below
carry such a note (the only externally-credited assets in the post are photos
and paintings, which are excluded here).

This post uses a distinct visual dialect from the 2016 augmented-RNNs set:
grayscale line-art on white, cells drawn as literal grid squares, and a
two-color accent system — **blue = the conditioning / FiLM-generator side,
salmon = the input / FiLM-ed network being modulated** — with operations as
small circle nodes (⊕ add, ⊙ elementwise multiply). Derive that
color-coded "modulator vs. modulated" grammar, not just individual images.

### conditional-generation — single-module pipeline with a side condition
[SVG](distill-2018-feature-wise-transformations/conditional-generation.svg) ·
[PNG](distill-2018-feature-wise-transformations/conditional-generation.png) ·
[section](https://distill.pub/2018/feature-wise-transformations/#feature-wise-transformations)
A minimal left-to-right pipeline: "noise" arrow enters a single rounded
"decoder" box, which emits an arrow into a photo of the generated sample (a
puppy); a second short arrow drops in from above carrying the "puppy" class
label as a side condition. The whole mechanism is one box, one main flow, one
orthogonal side-input. **Archetype:** a black-box module with a primary input
stream plus one auxiliary conditioning input entering from a perpendicular
direction. **Reuse for:** framing any "model does X, but conditioned on Y"
setup before the internals are opened up; the establishing shot of a
conditional system.

### concatenation-as-biasing — algebraic equivalence shown as a diagram
[SVG](distill-2018-feature-wise-transformations/concatenation-as-biasing.svg) ·
[PNG](distill-2018-feature-wise-transformations/concatenation-as-biasing.png) ·
[section](https://distill.pub/2018/feature-wise-transformations/#feature-wise-transformations)
A three-stage derivation read left to right. Stage 1: a weight matrix **W**
(grid, left half salmon for x-columns, right half blue for z-columns) times a
stacked [x; z] vector. Stage 2: the product is split into two independent
matrix-vector subproducts (a salmon Wₓ·x on top, a blue W_z·z below), joined
by curved fan-out leaders. Stage 3: the two resulting vectors feed a ⊕ node
whose output is one vector — the z-branch labelled "conditional bias". Staged
prose captions sit above each stage. **Archetype:** a proof-by-picture —
decomposing one operation into equivalent sub-operations to reveal that
concept A *is* concept B, using color to track which factor owns which columns.
**Reuse for:** showing two formulations are the same thing; any "this reduces
to that" identity where an operation splits into additive/independent parts.

### conditional-scaling — condition→vector→elementwise-combine modulation motif
[SVG](distill-2018-feature-wise-transformations/conditional-scaling.svg) ·
[PNG](distill-2018-feature-wise-transformations/conditional-scaling.png) ·
[section](https://distill.pub/2018/feature-wise-transformations/#feature-wise-transformations)
Two parallel horizontal lanes. Top (blue): "conditioning representation" →
"linear" box → a small blue scaling vector. Bottom (salmon): "input" vector
flows straight across to "output". The scaling vector drops vertically into a
⊙ (elementwise-multiply) node sitting on the input lane, where the two lanes
meet. The generated modulator turns a corner to act on the main stream at a
single node. **Archetype:** a learned modulator computed in one lane and
applied to a data stream in another via a single elementwise op node — the
canonical "predict parameters, then combine" shape (biasing is the identical
motif with ⊕ instead of ⊙). **Reuse for:** gating, FiLM/affine modulation,
steering-vector application — anywhere something learned is elementwise-applied
to an activation.

### film-architecture — generator network feeding parameters into a modulated stack
[SVG](distill-2018-feature-wise-transformations/film-architecture.svg) ·
[PNG](distill-2018-feature-wise-transformations/film-architecture.png) ·
[section](https://distill.pub/2018/feature-wise-transformations/#nomenclature)
Two coupled sub-systems separated by a faint vertical divider. Left: a blue
"FiLM generator" box takes "conditioning" and emits a bus labelled "FiLM
parameters". Right: the "FiLM-ed network" as a vertical stack alternating pale
"sub-network" blocks (faded salmon) with saturated salmon "FiLM" layers,
input at top → output at bottom. The parameter bus fans out from the generator
into *each* FiLM layer. **Archetype:** hypernetwork/two-network conditioning —
one network produces parameters that are injected at multiple points into a
second network, color separating producer (blue) from consumer (salmon).
**Reuse for:** hypernetworks, adapters, any "controller predicts params that
modulate a backbone at several layers" story; the system-level view above the
per-layer mechanism.

### film-vs-attention — two mechanisms contrasted on parallel rows
[SVG](distill-2018-feature-wise-transformations/film-vs-attention.svg) ·
[PNG](distill-2018-feature-wise-transformations/film-vs-attention.png) ·
[section](https://distill.pub/2018/feature-wise-transformations/#related-ideas)
A 2×N comparison grid, both rows starting from the same salmon stack of
feature-map slices. Top row (Attention): ⊙ with an α weight map, then a Σ
pooling step with three summation arrows, collapsing the maps into a tiny
3-slice vector — "summarizes / pools over locations". Bottom row (FiLM): ⊙
with a γ vector (β omitted, marked "… omitted for clarity"), producing a stack
the *same size* as the input — "conserves input dimensions". Shared left
operand, divergent right outcomes. **Archetype:** side-by-side mechanism
comparison — same starting object run through two pipelines on aligned rows so
the difference in what each preserves/destroys is visually obvious. **Reuse
for:** contrasting two operators (attention vs. gating, read vs. write, method
A vs. B) where alignment of the shared input makes the contrast legible.

### bilinear — vector-matrix-vector product unrolled across output elements
[SVG](distill-2018-feature-wise-transformations/bilinear.svg) ·
[PNG](distill-2018-feature-wise-transformations/bilinear.png) ·
[section](https://distill.pub/2018/feature-wise-transformations/#related-ideas)
One output vector **y** (small salmon row, top center) whose every element yₖ
is produced by a *distinct* vertical unit below it: a blue weight-matrix grid
Wₖ flanked by an x row-vector (left) and a z column-vector (right), i.e. a
literal xᵀWₖz sandwich. Three such units are drawn (k = 1, 2, 3) with curly-
brace leaders fanning up into their y-cells — repetition drawn literally, one
slice per output element. **Archetype:** a per-output-element weight *tensor*
made concrete — the full multiplicative x⊗z interaction, one matrix slice per
output coordinate. **Reuse for:** bilinear/multiplicative-interaction layers,
attention-score tensors, any "each output has its own weight matrix over two
inputs" structure.

### film-as-bilinear — sparse/low-rank factorization with zeroed cells shaded out
[SVG](distill-2018-feature-wise-transformations/film-as-bilinear.svg) ·
[PNG](distill-2018-feature-wise-transformations/film-as-bilinear.png) ·
[section](https://distill.pub/2018/feature-wise-transformations/#related-ideas)
The bilinear layout re-drawn as FiLM's special case. Same y-vector on top fed
by three k-units, but now each unit's weight matrix is mostly **gray (zero)
cells** with only a sparse blue diagonal / augmenting "1" cell active, and a
1-augmented x carries a highlighted salmon "1" entry. Below, a second row shows
the sparse γ/β vector obtained by multiplying a low-rank weight grid (again
mostly shaded) with the [γ; β] concatenation. Shading encodes structural
zeros. **Archetype:** showing a dense operator is secretly sparse/low-rank by
graying out the zero cells against the full dense template — a specialization-
by-shading diagram. **Reuse for:** "X is a restricted case of Y" arguments,
low-rank/sparse factorizations, weight-sharing or masking stories where the
point is which entries are forced to zero.

## Entries — distill-2020-bayesian-optimization/

Plot-style explanatory figures from a Bayesian-optimization walkthrough.
These fill a gap in the index: the augmented-rnns set is all wiring
diagrams, none quantitative. These are the *quantitative-explanation*
archetypes — uncertainty bands, acquisition-function overlays, posterior
samples, strategy races — to derive from when a figure must show a function,
a belief over it, or a decision rule reading off it.

### License

**CC-BY 4.0** (Agnihotri & Batra, "Exploring Bayesian Optimization",
Distill, 2020, DOI 10.23915/distill.00026; ISSN 2476-0757; source:
https://github.com/distillpub/post--bayesian-optimization). The post's
footer: "Diagrams and text are licensed under Creative Commons Attribution
CC-BY 4.0 … unless noted otherwise. The figures that have been reused from
other sources … can be recognized by a note in their caption: 'Figure
from …'." None of the figures indexed below carry such a note, so all fall
under CC-BY 4.0. Every derived figure's caption must attribute, e.g.
"Figure adapted from Agnihotri & Batra (2020), CC-BY 4.0." The SVGs are the
authored vector sources from the repo's `public/images/MAB_gifs/`; the PNGs
are local renders of those SVGs.

### GT — annotated function landscape
[SVG](distill-2020-bayesian-optimization/GT.svg) ·
[PNG](distill-2020-bayesian-optimization/GT.png) ·
[section](https://distill.pub/2020/bayesian-optimization/#activelearningprocedure)
A single smooth purple curve of "Gold content" over X on a clean light-gray
gridded frame — a bimodal objective with a small local peak near x=1 and the
true maximum near x=5. No decoration beyond axis titles; the shape *is* the
message (the thing we are trying to find the max of). **Archetype:** the
ground-truth objective drawn as one clean annotated curve, establishing the
landscape a method will search. **Reuse for:** introducing any loss/reward/
score surface before showing how a method explores it; the "here is the true
function" panel that later figures overlay beliefs onto.

### prior — flat uncertainty band, uninformed belief
[SVG](distill-2020-bayesian-optimization/prior.svg) ·
[PNG](distill-2020-bayesian-optimization/prior.png) ·
[section](https://distill.pub/2020/bayesian-optimization/#priormodel)
The same purple ground-truth curve, now behind a model's belief: a straight
black mean line at ~5 with a uniform-height gray `μ ± σ` band spanning the
whole X range. Legend names the three elements (Predicted μ, Ground Truth f,
μ ± σ). The band is flat everywhere — the model knows nothing yet.
**Archetype:** a probabilistic prior drawn as constant mean line plus
constant-width shaded uncertainty envelope. **Reuse for:** the "before any
data" state of any predictive model; the first frame of an active-learning
or belief-update sequence. Pairs with `posterior` as a before/after.

### posterior — uncertainty band collapsed at an observation
[SVG](distill-2020-bayesian-optimization/posterior.svg) ·
[PNG](distill-2020-bayesian-optimization/posterior.png) ·
[section](https://distill.pub/2020/bayesian-optimization/#activelearningprocedure)
The after-image of `prior`: one red observation ("Last Added Point") near
x=0.5 pins the black mean to the data, and the gray `μ ± σ` band pinches to
near-zero width at that point and fans back out with distance from it. The
purple ground truth still runs behind. Reading the two figures in sequence
shows an observation collapsing local uncertainty. **Archetype:** posterior
uncertainty band that narrows at observed points and widens away from them,
with the observation drawn as an emphasized marker. **Reuse for:** any
Gaussian-process / Bayesian-update figure; showing how one measurement
sharpens belief locally; the second frame of a sequential-decision panel.

### acq_fn — surrogate + acquisition-function overlay
[SVG](distill-2020-bayesian-optimization/acq_fn.svg) ·
[PNG](distill-2020-bayesian-optimization/acq_fn.png) ·
[section](https://distill.pub/2020/bayesian-optimization/#activelearningprocedure)
The full decision picture on one frame: black surrogate mean with gray
`μ ± σ` band, purple ground truth, a single red training point, and a green
"Acquisition function" curve overlaid on the same axes — the green curve
rises where the surrogate is uncertain/promising, so its argmax is where the
method drills next. Five-item legend ties each line to its role.
**Archetype:** a decision-rule curve overlaid on the belief it is computed
from, so the reader sees *why* the next point is chosen. **Reuse for:** any
"score function drives the next action" figure — acquisition functions,
exploration bonuses, saliency/utility overlays read jointly with a
prediction and its uncertainty.

### thompson — sampled functions from a posterior
[SVG](distill-2020-bayesian-optimization/thompson.svg) ·
[PNG](distill-2020-bayesian-optimization/thompson.png) ·
[section](https://distill.pub/2020/bayesian-optimization/#thompsonsampling)
Three colored wiggly curves (Sample 1/2/3) all threaded through one black
training point near x=0.5, each diverging more as it leaves the anchor,
riding inside a large gray `μ ± σ` envelope with a black dash-dot posterior
mean. The samples are tight where data pins them and spread where the model
is unsure. **Archetype:** several plausible functions drawn from a
posterior, shown as a fan of curves constrained at observations and free
elsewhere. **Reuse for:** visualizing distribution-over-functions, ensemble
disagreement, or any "many hypotheses consistent with the data" idea;
Thompson-style sampling of candidate curves.

### comp — strategy race / convergence comparison
[SVG](distill-2020-bayesian-optimization/comp.svg) ·
[PNG](distill-2020-bayesian-optimization/comp.png) ·
[section](https://distill.pub/2020/bayesian-optimization/#comparison)
Six labeled step-lines (Random, UCB, PI, EI, Thompson, GP-UCB), each a
distinct color + dash pattern + marker, climbing "Max Gold Sensed" against
iteration and all plateauing near the true max. Random lags and levels off
low; the acquisition-based curves shoot up faster — the gap between lines is
the point. **Archetype:** monotone best-so-far curves for competing methods
on shared axes, encoding each series by color *and* dash *and* marker so
they separate without relying on color alone. **Reuse for:** any "method A
vs B vs baseline over budget/iterations" comparison; ablations, learning
curves, sample-efficiency races.

### conv — best-so-far convergence, discrete budget
[SVG](distill-2020-bayesian-optimization/conv.svg) ·
[PNG](distill-2020-bayesian-optimization/conv.png) ·
[section](https://distill.pub/2020/bayesian-optimization/#example1)
One blue dash-dot line with big gold star markers tracing "Max Accuracy"
against "Number of calls to evaluate f(x)": flat and low for the first four
calls, a jump, another plateau, then a jump to ~1.0 — the staircase of a
best-so-far metric under an expensive, few-evaluation budget. **Archetype:**
a single monotone convergence curve with emphasized per-evaluation markers,
made for small integer budgets where each evaluation is costly. **Reuse
for:** showing progress of an expensive optimization/search; "how few calls
to reach good enough"; any best-so-far-vs-budget single-run trace.

## Entries — distill-2019-memorization-in-rnns/

Text-as-figure archetypes from "Visualizing memorization in RNNs" (Madsen).
These fill a gap no other index section covers: figures whose content is
**model-produced text itself**, drawn as data — monospace text on a
saturated panel, compared across conditions, with the property under study
highlighted inside the text.

### License

**CC-BY 4.0** (Madsen, "Visualizing memorization in RNNs", Distill, 2019,
DOI 10.23915/distill.00016; source:
https://github.com/distillpub/post--memorization-in-rnns, code MIT). The
post's footer: "Diagrams and text are licensed under Creative Commons
Attribution CC-BY 4.0 … unless noted otherwise", with reused-from-elsewhere
figures marked by a "Figure from …" caption note — the figure indexed below
carries no such note. Every derived figure's caption must attribute, e.g.
"Figure conventions adapted from Madsen (2019), CC-BY 4.0."

Note: the post's figures are HTML/CSS rendered by JS (no authored SVG). The
authored CSS is the code reference — a verbatim excerpt is saved here as
[ar-hero.css](distill-2019-memorization-in-rnns/ar-hero.css) (from the live post's style.css); the row markup
is `<div class="ar-hero"><div class="textarea"><span>…</span>…</div>
<div class="namearea"><span>label</span></div></div>` with one `<span>` per
character, background-color set per span.

### ar-hero — model text as stacked condition rows with in-text highlighting
[CSS](distill-2019-memorization-in-rnns/ar-hero.css) ·
[PNG](distill-2019-memorization-in-rnns/ar-hero.png) ·
[section](https://distill.pub/2019/memorization-in-rnns/)
Three stacked rows, one per condition (Nested LSTM / LSTM / GRU). Each row
is a grid `1fr 80px`: a deep-blue (#365d8d) panel of white monospace text
(padding 0.5em, line-height 1.4em, radius 10px 0 0 10px) beside a light
gray name tab (#EEEEEE, #E0E0E0 border, centered #555 label, radius
0 10px 10px 0); 10px gap between rows. Every character is a `<span>` whose
background color encodes the measured property (gradient connectivity,
viridis ramp); the shared anchor character gets a green cell and a white
0.2em `border-bottom` underline. All rows carry the *same* text in the
*same* geometry, so the eye diffs conditions directly; the evidence lives
in the tokens, not beside them. **Archetype:** model-produced text drawn as
data — one row per condition, right-docked label tabs, per-character
in-text highlighting of the property under study, a marked shared anchor.
**Reuse for:** any verbatim-completion comparison (steered vs unsteered
generations, prompt continuations across models or interventions),
token-level attribution/saliency over text, "same input, different
behavior" text panels.

## Derived so far

- steering-basics `fig-wedding` (2026-07-05): two condition rows (unsteered
  / + wedding vector) of the verbatim ActAdd Table 1 completions; panel
  recolored to the post's stream blue, binary orange cells on wedding
  words (post's vec token), white-underline anchor device remapped from
  selected-character to the shared prompt; figcaption slot replaced by a
  small gray in-figure keyline per house rules.

## Our promoted figures

Figures of ours judged good enough to derive from land in `ours/` with the
same entry format (license: ours, CC-BY 4.0 unless noted). None yet.
