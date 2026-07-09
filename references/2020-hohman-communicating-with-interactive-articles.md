---
source: https://distill.pub/2020/communicating-with-interactive-articles/
title: "Communicating with Interactive Articles"
authors: Fred Hohman, Matthew Conlen, Jeffrey Heer, Duen Horng (Polo) Chau
venue: Distill
published: 2020-09-11
doi: 10.23915/distill.00028
date-read: 2026-07-04
tool: WebFetch summaries + direct HTML/bibliography parsing (164-entry JSON bib extracted)
perspective: read as a design manual for producing our own interactive article on steering methods
known_gaps:
  - Interactive demos in the article itself not exercised (read from source, not a browser)
  - The ~100 non-example bibliography entries (theory papers) summarized only via the article's own framing, not read individually
---

# Communicating with Interactive Articles (Hohman et al., Distill 2020)

**TL;DR.** The closest thing to a review article / design manual for the
distill-style interactive post. It synthesizes education, journalism,
visualization, and HCI research into **five affordances** that interactive
articles provide over static ones, illustrated with ~60 exemplar articles
(see [example gallery](interactive-article-examples.md)), then candidly covers
why the medium is rare: authoring cost, tooling immaturity, archival fragility,
and academic incentive misalignment. Authors write as "practitioners,
researchers, and tool builders" — Conlen built Idyll, Conlen & Hohman ran
The Parametric Press.

## Framing

Computing revolutionized *distribution* of writing but the *form* stayed
static; hypertext-era visions (Kay, Engelbart, Nelson's StretchText) never
became mainstream because platforms prioritize ease of authoring over dynamic
capability. Interactive articles are presented as the medium that
operationalizes research-backed learning principles inside written
communication.

## The five affordances

The load-bearing taxonomy. Each affordance = a recurring communication
problem + the interaction techniques that address it + the theory grounding.

### 1. Connecting people and data (engagement)

- Argument: visual appeal and emotional engagement increase time-on-page and
  learning; animation communicates state transitions, uncertainty, causality,
  narrative.
- Theory: Mayer's multimedia principle ("people learn better from words and
  pictures than words or pictures alone"); aesthetics→attitude effect from
  journalism research.
- Techniques: animation, **unit visualizations** (each dot = one person —
  NYT "Punishing Reach of Racism for Black Boys"), scrollytelling vs.
  stepper layouts, empathy games (FT "Uber Game", Wired "Cutthroat
  Capitalism"), play as narrative device ("Parable of the Polygons").

### 2. Making systems playful (accessibility of complex systems)

- Argument: sandboxed in-browser models/simulations let readers probe a
  system "without worrying about technical overhead or other experimental
  consequences" — zero-setup active learning.
- Theory: active learning; constructivism (learning by manipulating models).
- Techniques: parameter-adjustable simulations (boids; "On Particle
  Physics"), hyperparameter playgrounds ("How to Use t-SNE Effectively",
  "Understanding UMAP"), in-browser ML via TensorFlow.js (Teachable
  Machine), Distill's own handwriting-LSTM article.
- **Most relevant affordance for a steering-methods post** — steering *is*
  a system readers should get to poke.

### 3. Prompting self-reflection (participation)

- Argument: asking readers to predict before revealing activates
  self-explanation, a metacognitive process that improves recall.
- Theory: self-explanation (Chi et al.); testing effect (Roediger &
  Karpicke); spaced repetition.
- Techniques: NYT "You Draw It" (sketch the trend before seeing data),
  social comparison ("Gyllenhaal experiment", Quartz circle-drawing),
  low-stakes quizzes with immediate feedback, embedded spaced-repetition
  ("Quantum Country").

### 4. Personalizing reading (relevance)

- Argument: content driven by the reader's own location/demographics/input
  increases intrinsic motivation; reader-controlled pacing and segmentation
  manage comprehension speed.
- Theory: personalization→intrinsic motivation; segmenting theory (complex
  lessons in "bite-sized parts").
- Techniques: location-driven narratives (NYT "How Much Hotter Is Your
  Hometown"), input-driven results (Bloomberg "Will Your Job Be Automated"),
  stepwise reveal ("A Visual Introduction to Machine Learning").

### 5. Reducing cognitive load (managing complexity)

- Argument: details-on-demand keeps an overview readable while letting the
  curious drill in. Follows Shneiderman's Visual Information-Seeking Mantra:
  "overview first, zoom and filter, then details-on-demand."
- Theory: cognitive load theory; Gestalt grouping.
- Techniques: tooltips; clickable anatomical/diagram segments ("How does the
  eye work?", "Earth Primer"); **annotated/colorized math** ("Why Momentum
  Really Works", Azad's "Colorized Math Equations", Setosa "Image
  Kernels"); StretchText-style expandable text; link preview cards.

## Challenges for authoring (why the medium is rare)

1. **Production cost.** "Creating interactive articles today is difficult
   ... closer to building a website than writing a blog post." Every custom
   diagram is designed and implemented individually.
2. **Team skills.** Successful pieces come from teams (data, design,
   journalism, engineering); current tools don't support that collaboration.
3. **Tooling immaturity.** Idyll, Observable, Apparatus, D3, Webstrates,
   LOOPY "mainly help with reducing the necessary programming tedium" — none
   operationalize the educational research above. Even Idyll assumes git +
   terminal + HTML fluency.
4. **Web decay & archival.** Articles break within years as the platform
   moves. Parametric Press's answer: offer WARC (Web ARChive) downloads of
   each issue.
5. **Device & accessibility burden.** Must work on mobile, slow
   connections, and for readers with disabilities ("alternative modes of
   presenting content"). Interactivity *worsens* the accessibility baseline
   of static text.
6. **Academic incentives.** Interactive exposition is "extra" — it earns no
   credit in evaluation systems built around papers. (Distill existed partly
   to fix this; it went on hiatus in 2021.)

## Critical reflections (Parametric Press lessons)

- Editors collaborated with authors **over four months**, providing
  technical + design + editorial help; "authors develop interactive
  communication skills like any other skill: through continued practice,
  feedback, and iteration."
- Real-world constraints beyond research prototypes: house style, page
  weight, runtime performance, mobile *and* desktop legibility.
- Non-programmer authoring is possible: one author produced dynamic
  graphics with Apparatus + markup and no code, surprising Apparatus's own
  creator.

## Looking forward / open problems

- **Few outlets** accept interactive scholarship (Distill, VISxAI,
  Parametric Press, Observable) and all "target a narrow group of authors,
  namely those who have programming skills."
- **Empirical evaluation gap:** "There is limited empirical evaluation of
  the effectiveness of interactive articles." Publishers sit on engagement
  metrics; lab studies may not generalize. The affordances are
  theory-backed, not RCT-backed — cite accordingly.
- **The NYT anecdote is a trap:** the widely-repeated claim that readers
  don't interact (so "move away from interactivity") is countered by later
  research: readers, "even those on mobile devices, are interested in
  utilizing interactivity when it is a core part of the article's message."
  Interactivity fails when decorative, not when load-bearing.
- **Closing caution:** "Not everything needs to be interactive." Ask per
  figure whether interaction improves communication for the audience.

## Learnings for our own work

See [learnings.md](../learnings.md) for the distilled, actionable version
(design checklist + tooling stance). Key direct imports from this paper:

1. Use the **five affordances as a per-figure design checklist** — each
   interactive element should be justifiable under at least one affordance,
   or be static.
2. Plan for the **cost asymmetry**: budget like a small website, not a blog
   post; scope interactivity to where it is load-bearing.
3. **Archive from day one** (self-contained assets, pinned deps; WARC or
   equivalent) — interactive articles rot faster than static ones.
4. Prediction-before-reveal ("You Draw It" pattern) is cheap to build and
   directly applicable to steering results (e.g., "guess the behavioral
   delta before we show the eval").
5. The theory citations in this paper (Mayer, Chi, Roediger & Karpicke,
   Shneiderman) are the right ones to cite when we justify design choices
   in our own article — bibliography extracted to
   [data/hohman2020-bibliography.json](data/hohman2020-bibliography.json)
   (164 entries; 61 tagged exemplars listed in
   [interactive-article-examples.md](interactive-article-examples.md)).
