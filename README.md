# inquire

Meta-repository about **doing interactive articles** — references, learnings,
and craft notes for distill.pub-style publications. The reading side of the
work; actual articles live in their own project repos.

Also home of the **inquire server** ([server/](server/README.md)): a wrapper
that makes any static post Claude-interactive — select text or a figure in
the browser, ask a question, and a Claude Code session answers in a sidebar
or edits the post live (auto-reload). Chats are logged under `sessions/`.

```sh
node server/serve.js <post-dir> [port]
```

## Contents

- [learnings.md](learnings.md) — distilled, opinionated principles: design
  checklist (five affordances), interactivity tiers, prose–visual rules,
  tooling stance, anti-patterns. **Start here.**
- [references/figures/](references/figures/README.md) — **figure index**:
  exemplar diagrams (Distill, CC-BY) with archetype descriptions, SVG
  source, and previews. Every figure we make derives from an entry here —
  process in [.claude/skills/derive-figure/](.claude/skills/derive-figure/SKILL.md).
- [references/](references/) — one summary file per source, with provenance
  frontmatter (source, date-read, tool, perspective, known_gaps):
  - [2020-hohman-communicating-with-interactive-articles.md](references/2020-hohman-communicating-with-interactive-articles.md)
    — the review article / design manual for the medium (five affordances,
    authoring challenges, Parametric Press lessons).
  - [distill-craft-notes.md](references/distill-craft-notes.md) — three
    Distill articles (Augmented RNNs, Handwriting, FiLM) read and
    reverse-engineered: narrative structures + technical anatomy (D3/SVG,
    web components, in-browser LSTM worker, layout grid, citation infra).
  - [interactive-article-examples.md](references/interactive-article-examples.md)
    — gallery of 61 exemplar interactive articles from Hohman et al.'s
    bibliography, grouped by affordance; raw data in
    [references/data/](references/data/).

## Conventions

Same spirit as the steering repo's `research/` folder: every reference
summary carries provenance frontmatter, and `known_gaps` seeds follow-up
reading. Add new sources as `references/<year>-<author>-<slug>.md` and fold
durable conclusions into `learnings.md`.
