# Build Week demo script

Target length: **2:50**. The final video must be public on YouTube, include narration, and remain under three minutes.

Avoid background music, third-party logos, browser bookmarks, notifications, API keys, account details, and unrelated tabs. Record the deployed build in a fresh browser profile at a 1440 × 900 or larger viewport.

## 0:00–0:18 — The problem

**Screen:** Margin opens directly into the Ternus article.

**Narration:** “Most AI writing tools make you leave the document and negotiate with a chat box. Margin keeps the draft primary. GPT-5.6 behaves like an editor beside the work: it notices problems, researches what the writer asks for, and never silently rewrites authored prose.”

## 0:18–0:42 — Ambient and document-level review

**Screen:** Point out the reading indicator and anchored margin markers. Open Review.

**Narration:** “As the draft settles, Margin identifies unusually useful local findings—shifts, tensions, and open threads—and anchors them to the passage that caused them. Separately, it infers the document’s purpose, reader, thesis, and voice, then gives whole-draft notes. I can edit that brief and ask for structural proposals across the document.”

## 0:42–1:15 — Research in place

**Screen:** Scroll to the prefetched `#[research …]` block, show the ready state, and insert it.

**Narration:** “A `#[…]` directive is an instruction embedded where its answer belongs. Margin starts preparing it after I pause, using GPT-5.6 with web search and primary-source preference. When I insert the result, the directive becomes ordinary Markdown with an inline source caption. The research does not disappear into a proprietary card.”

## 1:15–1:42 — Rich but portable formats

**Screen:** Change chart style, show diagram direction, and adjust the native widget slider.

**Narration:** “The same syntax produces charts, diagrams, editorial images, and interactive widgets. These are native controls while I am writing, but each freezes into a portable asset, editable source data, and a static Markdown fallback.”

## 1:42–2:12 — Discuss and apply a finding

**Screen:** Open one finding, reveal its proposal, open Discuss, enter a short pushback, then apply the revised change and show the diff highlight.

**Narration:** “An editorial finding is not a command. I can inspect the diagnosis and proposed resolution, discuss it with Margin, or reject it. GPT-5.6 can revise the issue, the proposal, or both in response. If I apply a change, Margin preserves the completed finding and highlights exactly what changed.”

## 2:12–2:30 — Context and ownership

**Screen:** Open Context, show provided and discovered sources, then Save Markdown.

**Narration:** “Files and URLs can guide research and review, while discovered sources remain visible. The API key stays on the server. The writer can always save the work as Markdown and leave with the document intact.”

## 2:30–2:50 — Codex and close

**Screen:** Briefly show the repository README or a clean end card with the Margin mark.

**Narration:** “I built Margin with Codex and GPT-5.6. Codex helped me inspect the running app, reproduce UX failures, implement the editor and model integrations, and verify each revision. I made the product decisions that keep the document primary, changes reviewable, and every result portable. Margin is AI for writers who still want to be the author.”

## Recording checklist

- [ ] Final deployed build and final commit.
- [ ] Fresh browser profile with no saved local state surprises.
- [ ] Live calls prefetched before recording; deterministic fallback rehearsed.
- [ ] Widget slider, chart selector, finding discussion, and applied diff verified immediately before capture.
- [ ] Narration names both Codex and GPT-5.6 and explains their specific roles.
- [ ] Runtime is below 2:55.
- [ ] Video is public, not unlisted, and has clear audio.
