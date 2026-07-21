# Margin — Devpost submission package

This file is the copy-ready source of truth for the Devpost form. It is organized around the [official Build Week requirements](https://openai.devpost.com/rules) and common Devpost project fields.

## Submission metadata

**Project name:** Margin

**Category:** Work & Productivity

**Tagline:** AI for writers who still want to be the author.

**One-line description:** Margin is a Markdown writing environment where GPT-5.6 researches ahead, leaves precise editorial notes beside the relevant prose, and proposes visible changes without taking authorship away from the writer.

**Built with:** Codex, GPT-5.6, OpenAI Responses API, Structured Outputs, web search, React, CodeMirror, Express, TypeScript, Zod, Vite, Docker, Render

**Working project:** [margin-m486.onrender.com](https://margin-m486.onrender.com)

**Code repository:** [github.com/kbaxter/margin-app](https://github.com/kbaxter/margin-app)

**Public YouTube demo:** **ADD URL AFTER UPLOAD**

**Primary Codex `/feedback` Session ID:** `019f7e17-9b84-73b2-9a1d-76a9c7b6fa90`

## Project story

### Inspiration

Most AI writing products turn the work into a conversation with an assistant. The writer leaves the sentence, explains the task in a second interface, and receives generated text detached from the place where it belongs. Margin starts from a different premise: the document should remain the primary interface, and AI should behave more like an excellent editor in the margin.

The target is a serious writer who cares about prose, evidence, and ownership. Margin should help that writer see more clearly and research more quickly without making the document feel machine-authored.

### What it does

Margin is a calm, typography-first Markdown editor with two complementary kinds of intelligence.

First, GPT-5.6 reads alongside the writer. It identifies consequential shifts, tensions, and open threads and anchors each observation to the passage that caused it. A separate whole-document review makes its interpretation inspectable as an argument spine: three to seven claims from premise to conclusion, each linked to its exact basis in the draft and assessed as grounded, developing, contested, or open. The writer can correct any claim; Margin preserves its first reading, marks every downstream dependency for reconsideration, and traces the correction into a reviewable revision plan. Every finding can also be discussed, refined, dismissed, resolved, or applied as a visible change. Margin never silently replaces authored prose.

Second, Margin introduces `#[…]` directives for research and computed media. A writer can request a sourced table, chart, diagram, editorial image, or interactive widget directly in the prose. Margin begins preparing the result after the writer pauses. When the result is ready, Insert replaces the directive in place with ordinary Markdown and portable assets, including concise inline source captions and static fallbacks.

The result is an AI-assisted writing environment whose exit format is still Markdown and whose author is still the writer.

### How we built it

The client is a React and CodeMirror writing surface with custom editor decorations for anchored findings, rendered tables, computed previews, completed-change diffs, and native interactive widgets. Browser-local companion state preserves documents and editorial state without trapping the source text.

An Express server is the only OpenAI boundary. It uses the Responses API, GPT-5.6 models, web search, and schema-constrained outputs validated with Zod before results enter the editor. The server also handles timeouts, retries, request limits, security headers, and a clearly labeled deterministic demonstration path. The OpenAI API key remains server-side.

Charts, diagrams, and widgets are serialized as portable assets with editable JSON specifications and static SVG or Markdown fallbacks. The production app is packaged in a multi-stage Docker image and deployed as one same-origin service on Render.

### How GPT-5.6 is used

GPT-5.6 is product infrastructure, not a decorative call. It performs web research with primary-source preference; returns validated table, chart, diagram, image-brief, and widget specifications; produces local findings and an exact-anchored argument spine; maintains evolving issue discussions; revises diagnoses and proposals in response to writer pushback; and plans document-wide revisions against an editable brief and the writer’s corrections to its reading.

Generated images use a GPT-5.6 editorial brief and accessibility metadata before the OpenAI image model creates the final asset.

### How Codex was used

Codex was the primary engineering collaborator. Across the main build thread, it inspected and operated the running application, traced CodeMirror and persistence behavior, reproduced UX failures from screenshots, implemented the OpenAI and editor integrations, revised interactions through repeated user testing, created the portable chart/diagram/widget pipeline, added safeguards and tests, deployed the service, and verified the public judge path.

The entrant made the consequential product and design decisions: keep the document primary; prohibit silent rewrites; anchor notes to source passages; let issue discussion revise both diagnosis and proposal; insert research where requested; keep sourcing intentional and inline; render only structures that benefit from rendering; and preserve every richer format as portable Markdown plus assets.

### Challenges

The hardest problem was not generating prose. It was fitting model-backed behavior into an editor without interrupting writing or obscuring ownership. CodeMirror virtualizes its document view, while findings, previews, rendered tables, diffs, and interactive widgets all need stable positions as the document changes. That required careful state mapping and editor decorations rather than a separate results dashboard.

Research introduced a second tension: live web work is slow, but an inserted result must remain trustworthy and portable. Margin uses pause-aware precomputation, schema-constrained responses, primary-source preference, visible provenance, and explicit insertion. Rich formats created a third challenge: charts and widgets should feel native in Margin while still exporting to ordinary files.

### Accomplishments

- A complete writing workflow rather than a chat wrapper: create, open, rename, edit, review, research, discuss, revise, save, and export.
- Local findings that remain anchored to the prose while the document scrolls.
- An inspectable, exact-anchored argument spine the writer can correct, with visible downstream consequences and revision planning.
- Whole-document review with an editable purpose, reader, thesis, and voice brief.
- Research that precomputes after a pause and inserts exactly where requested.
- Tables, charts, diagrams, editorial images, and genuinely interactive widgets with portable fallbacks.
- Reviewable issue discussions and explicit applied-change diffs.
- A server-only OpenAI boundary, deterministic fallback, 28 automated checks, production build, and public deployment.

### What we learned

The most useful AI writing interface is often not another place to ask questions. It is a set of small, accountable affordances attached to the draft: a note beside the sentence, a research instruction where evidence belongs, a proposal that can be argued with, and a diff that makes agency visible.

Portability also changes product behavior. Requiring every computed result to become Markdown or a normal asset prevents the interface from treating its own cards as the final product. The draft—not the application state—has to remain the durable object.

### What’s next

Next steps include document collections with shared context, publication-aware style checks, citation refresh and staleness monitoring, richer keyboard-first table editing, export packages for static-site systems, and collaboration that preserves the same anchored, reviewable editorial model.

## Testing instructions

No account, API key, or payment is required.

1. Open [margin-m486.onrender.com](https://margin-m486.onrender.com) in a current desktop Chrome or Safari browser. A free Render instance may need a short cold start.
2. Choose **Apple’s Next CEO Is a Hardware Engineer** from the document-title menu.
3. Notice the reading indicator and anchored margin findings. Open **Review**, choose a claim in the argument spine to locate its exact basis, then choose **Correct** and revise Margin’s reading. Later claims become **Reconsider**; choose **Trace implications** to see the correction carried into a document-level plan.
4. Scroll to a prepared `#[research …]` block. Inspect its sources, then choose **Insert** to replace the directive in place.
5. Change the prepared chart style or diagram direction and drag a slider in the widget preview.
6. Open a margin finding, choose **Discuss**, and respond to the diagnosis or proposal. Apply a proposed change and select the completed finding to inspect the diff.
7. Open **Context** to add or remove a URL or small text file and inspect sources discovered during research.
8. Choose **Save Markdown** to export the document.

Live model-backed behavior is funded by the entrant. The included Apple walkthrough also has a clearly labeled deterministic fallback so the editor remains testable if the model service is temporarily unavailable.

## Suggested Devpost gallery

Use three clean 16:9 images without browser chrome:

1. **Hero — Writing remains primary.** The Ternus article with two anchored margin findings visible.
2. **Research becomes part of the draft.** A prepared sourced table immediately before insertion, showing the directive, preview, and Insert control.
3. **Editorial changes remain accountable.** An open finding with its proposal and a visible before/after diff.

Suggested cover caption: **“Research in place. Editorial judgment in the margin. The draft remains yours.”**

## YouTube package

**Suggested title:** Margin — AI for writers who still want to be the author | OpenAI Build Week

**Suggested description:**

> Margin is a Markdown writing environment where GPT-5.6 researches ahead, leaves anchored editorial findings, and proposes visible changes without taking authorship away from the writer. Built with Codex for OpenAI Build Week.
>
> Try it: https://margin-m486.onrender.com
>
> Source: https://github.com/kbaxter/margin-app

Use the final frame or gallery image 1 as the thumbnail. Do not add music or third-party logos.

## Third-party disclosure

Margin uses React, CodeMirror, Express, the official OpenAI JavaScript SDK, Zod, Lucide, TypeScript, Vite, Docker, and Render. Package versions are locked in the repository. Demonstration documents cite their factual sources. Generated editorial graphics are labeled and saved as document assets.

## Entrant attestation

**Copy-ready statement:** “Margin was newly created during the July 13–21, 2026 submission period. No version of Margin existed before July 13, 2026. The repository’s initial commit is dated July 20, 2026.”

## Final paste-and-submit checklist

- [x] Work & Productivity category selected.
- [x] Description explains the product’s features and functionality.
- [x] Public MIT-licensed repository URL included.
- [x] README explains Codex collaboration, human decisions, and GPT-5.6 usage.
- [x] Working project is public, free to test, and requires no account.
- [x] `/feedback` recorded and Session ID included.
- [x] Third-party software and content disclosed.
- [x] New-project entrant attestation confirmed and completed.
- [ ] Public YouTube video uploaded, confirmed below three minutes, and linked everywhere.
- [ ] Three gallery images captured and uploaded.
- [ ] Devpost preview checked for broken Markdown or truncated fields.
- [ ] Final submission completed before July 21, 2026 at 5:00 PM PDT.
