# Human–agent interaction for creating and refining figures — deep research report

*Produced 2026-07-08 by the deep-research workflow (5 search angles, 21 sources fetched, 103 claims extracted, 25 adversarially verified with 3-vote panels: 21 confirmed, 4 refuted). Question: why does the describe-geometry-in-words iteration loop feel horrible, and what do better systems do?*

## Summary

The literature strongly converges: **verbal description of spatial targets is measurably the worst modality for spatial edits.** On-canvas pointing/scribbling halves edit-authoring time for spatial tweaks (16.9s vs 30.3s); a direct-manipulation layer over a conversational LLM made users 50% faster with 72% shorter prompts. The winning pattern is **hybrid, not replacement**: keep the chat for semantic intent, add element-level selection on the SVG for spatial scope (the combination rated best of three conditions in a 30-participant study). For "keep everything, change only this," the evidence supports **scoped structured deltas over the declarative spec** — element-ID-referencing diffs plus an explicit lock/pin mechanism — never full regeneration, which benchmarks show frequently *degrades* SVGs (raw path-coordinate editing is the dominant LLM failure mode; this independently validates the figlines declarative-spec choice). Iteration cadence evidence suggests ~15s per refinement step is a comfortable pace; minutes-long LLM round-trips exceed it by an order of magnitude — so trivial geometric tweaks must be local and instant, with the agent reserved for semantic/structural changes.

## Verified findings

### 1. Pointing beats describing, with numbers (HIGH, votes 3-0 ×4, 2-0)
Orientation changes took ~half the time drawn vs typed (M=16.9s vs 30.3s; IUI '26, N=30 within-subjects). DirectGPT (CHI 2024): 50% faster, 50% fewer and 72% shorter prompts editing text, code, and vector images vs baseline ChatGPT. Creo users: "drawing felt more direct than trying to phrase it." SketchGPT (UIST 2025) demonstrates sketch+speech deixis made directly over on-screen content rather than in a separate chat panel.
Sources: arxiv 2602.08830, arxiv 2310.03691, arxiv 2604.13956, dl.acm.org/10.1145/3746059.3747598

### 2. Hybrid beats either alone (HIGH, 3-0 ×2)
Visual marks + text rated best for iterative refinement (Combination M=6.2 vs Visual-only 5.8 vs Text-only 4.8, p<.001). Marks carry spatial scope; text carries semantic intent ("the model knows what a golden retriever looks like better than I can sketch"). Text remains superior for semantic and global changes. **Prescribes: keep the sidebar chat, add on-canvas deixis that composes with it.**
Source: arxiv 2602.08830 (IUI '26, N=30)

### 3. "Change only this" = scoped diffs + locking (HIGH, 3-0 ×2, 1-1 on drift-reduction)
Creo (MIT CSAIL preprint, N=15): incremental diff-based updates instead of whole regeneration; region-scoped masking so changes apply only within selection; a **locking mechanism** freezing prior decisions so subsequent edits affect only unlocked regions/attributes. Locking is *more* enforceable in a declarative spec than in diffusion. Caveat: raster/diffusion domain; SVG transfer is inference.
Source: arxiv 2604.13956

### 4. Never let the model regenerate raw SVG (HIGH, 2-0, 3-0)
SVGEditBench V2: across 22 models (incl. GPT-4o, Gemini 1.5 Pro), most instruction-edit outputs landed *farther from ground truth than the unedited original*; dominant failure = `<path>` coordinate editing. Corroborated by SVGenius (ACM MM 2025) on newer frontier models. **Directly validates figlines: the model edits a high-level spec; geometry is computed.** Caveat: early-2025 model vintage; single-turn benchmark.
Source: arxiv 2502.19453

### 5. Element-level deixis is a pure UI layer — no model changes (HIGH, 3-0 ×3, 2-0)
DirectGPT mechanism: auto-assign unique IDs to each SVG element; demonstrative words in the prompt are replaced by the IDs of elements the user selected/clicked/dragged (implemented on unmodified gpt-3.5-turbo). Alternative: log recent hover events (element IDs + durations) and let the model resolve "this/that" from the log (arxiv 2511.02378 — prototype-only, evaluation deferred). Output side: model emits small targeted JSON action commands referencing element IDs over a declarative scene state.
Sources: arxiv 2310.03691, arxiv 2511.02378

### 6. Sketch-n-Sketch: existence proof for spec+canvas bidirectionality (HIGH, 3-0 ×3)
UIST 2019: mouse manipulation of SVG output is translated into localized, refactoring-like edits of an underlying plain-text program; edits the GUI can't express fall back to text editing without breaking future direct manipulation; selecting a canvas element opens a tool menu where each tool returns **multiple candidate edits, hover live-previews each** on both code and canvas. A deterministic, sub-second path for trivial tweaks that never round-trips through an LLM. Caveats: general-purpose language, not a line-spec; only 4/15 benchmark tasks completable GUI-only.
Source: arxiv 1907.10699

### 7. Latency and galleries (MEDIUM, 2-1, 3-0)
Sequential Gallery (SIGGRAPH 2020): novices reached satisfactory results in mean 5.36 iterations at ~14.8s per selection step (N=6, preliminary); small 2D candidate galleries per step converged in significantly fewer iterations than 1-D sequential refinement (synthetic functions, p<0.001). Treat as order-of-magnitude guidance: **per-iteration budget ~15s; minutes-long rounds are 10× over.**
Sources: arxiv 2005.04107, arxiv 1907.10699

## Refuted in verification (do not rely on these)

- SketchGPT's user-study superiority claims for sketch+speech over unimodal (1-2, 1-2) — the mechanism is demonstrated, the study evidence didn't hold up.
- "Put-That-There and follow-ups established users default to pointing when verbal description is cumbersome" (0-3) — the classic-HCI narrative is not the evidence; the surviving quantitative sources above are.
- "Adaptive 2D galleries let users evaluate options in parallel without sliders even when unfamiliar with the design space" (0-3).

## Caveats

Domain transfer is the biggest systematic caveat: the strongest numbers come from raster/diffusion editing or mixed text/code/vector tasks, not SVG+declarative-spec systems specifically (Sketch-n-Sketch bridges to SVG). Several key sources are non-peer-reviewed preprints with system-author bias. SVGEditBench tested early-2025 models — 2026 frontiers may be better at raw SVG, though mid-2025 SVGenius still found coordinate manipulation the weakest capability. No study directly compares partial spec regeneration vs full-candidate regeneration for LLM vector editing.

## What this means for inquire, concretely

Pain points → patterns:

| Pain point | Fix | Evidence |
|---|---|---|
| Describing geometry in prose | Element-level pointing: click a connector/node in the inlined candidate SVG → its id (figlines specs already carry `data-conn` ids and node names!) attaches to the message, like text annotations do today | Findings 1, 2, 5 |
| Minutes-long rounds for trivial tweaks | Split by kind: spatial tweaks stay local and instant (corridor drag exists; extend toward select-element → small menu of candidate operations with hover preview); the agent is only for semantic/structural changes | Findings 6, 7 |
| Full-candidate regeneration | Agent emits **spec diffs** (JSON-patch-like ops on nodes/corridors/connectors, referencing ids), server/browser recomputes via figlines; never a whole new SVG per tweak | Findings 3, 4, 5 |
| No "keep everything, change this" | **Lock/pin**: reader marks elements as locked in edit mode; locked ids travel with the message; the agent may not emit diffs touching them (mechanically checkable before applying) | Finding 3 |
| Misunderstandings surface a round-trip late | Diffs are previewable: render the proposed diff beside the current state (accept/reject like suggestions), instead of discovering the misread in the next PNG | Findings 3, 6 |

Ranked implementation order — **Status (2026-07-09): all four shipped in `server/` and used in session 2026-07-05** (post attention/residual-stream, threads t-001/t-002):
1. **SVG element annotation** — ✓ shipped. Click an element in a chat candidate → its `data-conn`/node id batches into the message like a text annotation. `server/client.js` (`wireElementAnnotations`); `server/serve.js` folds it into `target.element {asset, id}`; contract in `server/THREAD_AGENT.md` ("Reading `annotations`").
2. **Spec-diff protocol for thread agents** — ✓ shipped. Agents emit a scoped patch (delta on nodes/corridors/connectors/tune, referencing ids); `server/figlines.js` `applyPatch()` + the `node server/figlines.js apply <asset.svg> <patch.json>` CLI regenerate touched connectors in place. Contract in `THREAD_AGENT.md` step 3 ("Iterate by PATCH, never by rebuild"). Kills regeneration drift + enables locking.
3. **Locks in edit mode** — ✓ shipped. `spec.locks` in `figlines.js`; a patch touching a locked id is refused (`lockViolations`) at apply time; lock/unlock exposed in the client ops menu.
4. **Candidate operations menu** — ✓ shipped. `server/client.js` connector ops menu (Sketch-n-Sketch-style: select a connector → deterministic alternatives — lock/unlock, depart/arrive sides, arrow — each live hover-previewed and committed on click).

## Sources (fetched and read)

- arxiv 2602.08830 — visual vs text prompts for image editing (IUI '26)
- arxiv 2310.03691 — DirectGPT (CHI 2024)
- arxiv 2604.13956 — Creo (MIT CSAIL)
- dl.acm.org/doi/10.1145/3746059.3747598 — SketchGPT (UIST 2025)
- arxiv 2511.02378 — put-that-there-revisited hover-log deixis
- arxiv 2502.19453 — SVGEditBench V2
- arxiv 1907.10699 — Sketch-n-Sketch (UIST 2019)
- arxiv 2005.04107 — Sequential Gallery (SIGGRAPH 2020)
- tldraw.dev/starter-kits/agent, tldraw.dev/docs/ai, tldraw.dev/blog/make-real-the-story-so-far — practitioner chat+canvas patterns
- arxiv 2402.06071, arxiv 2310.09985, dl.acm.org/doi/10.1145/1879831.1879836 — galleries vs sequential refinement
- nngroup.com response-time limits, idl.cs.washington.edu 2014 latency-InfoVis, dl.acm.org/doi/full/10.1145/3772318.3790716, arxiv 2507.22352, 100ms-thresholds study — latency budgets

*Verification stats: 5 angles, 21 sources, 103 claims extracted, 25 verified (21 confirmed / 4 refuted / 0 unverified), 7 findings after synthesis.*
