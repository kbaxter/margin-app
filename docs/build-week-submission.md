# Margin — Devpost submission package

This file is the copy-ready source of truth for the Devpost form. It is organized around the [official Build Week requirements](https://openai.devpost.com/rules) and common Devpost project fields.

## Submission metadata

**Project name:** Margin

**Category:** Work & Productivity

**Tagline:** AI for writers who still want to be the author.

**One-line description:** Margin is a Markdown editor where GPT-5.6 researches ahead, leaves editorial notes beside the relevant prose, and makes every interpretation and proposed edit inspectable.

**Built with:** Codex, GPT-5.6, OpenAI Responses API, Structured Outputs, web search, React, CodeMirror, Express, TypeScript, Zod, Vite, Docker, Render

**Working project:** [margin-m486.onrender.com](https://margin-m486.onrender.com)

**Code repository:** [github.com/kbaxter/margin-app](https://github.com/kbaxter/margin-app)

**Public YouTube demo:** **ADD URL AFTER UPLOAD**

**Primary Codex `/feedback` Session ID:** `019f7e17-9b84-73b2-9a1d-76a9c7b6fa90`

## Project story

### Inspiration

Margin draws on J.C.R. Licklider’s idea of human-computer symbiosis and Apple’s Knowledge Navigator: computing that expands a person’s capacity to think. In a writing tool, that means helping the writer notice relationships, test an argument, and find evidence while staying close to the work.

I kept running into the same interruption in AI writing tools: using the model meant leaving the sentence, restating the problem in a prompt, and receiving text somewhere else. I wanted the intelligence to meet the writer inside the document. Margin gives the model a focused role there: research, read closely, and offer editorial judgment tied to the text.

It is built for a writer who cares about prose, evidence, and control over every change.

### What it does

Margin is a calm, typography-first Markdown editor. GPT-5.6 works in two modes.

As an editor, it identifies consequential shifts, tensions, and open threads. Each observation is anchored to the passage that prompted it. The document review presents Margin’s interpretation as an argument spine: three to seven claims from premise to conclusion, each linked to an exact passage and assessed as grounded, developing, contested, or open. The writer can correct a claim and see which later claims depend on it. Margin then uses that correction to prepare a revision plan. Local findings can be discussed, refined, dismissed, resolved, or applied with a visible diff. Authored prose changes only after an explicit action.

The same `#[…]` syntax also delegates work. A plain instruction acts on the paragraph where it appears: verify a quotation, add a citation, tighten a transition, or handle another bounded edit. Margin works after the writer pauses and returns a unified inline diff with Apply and Discard controls. Instructions prefixed with `research`, `chart`, `diagram`, `image`, or `widget` prepare sourced material and computed media. **Insert** replaces those directives with Markdown and portable assets, including concise source captions and static fallbacks.

The saved document remains Markdown. Margin’s analysis stays with the application; the writer’s work remains useful outside it.

### How we built it

The client uses React and CodeMirror. Custom editor decorations position findings, rendered tables, computed previews, completed-change diffs, and interactive widgets inside the writing surface. Browser-local companion state preserves documents and editorial state; the source itself remains Markdown.

An Express server handles every OpenAI request. It uses the Responses API, GPT-5.6 models, web search, and schema-constrained outputs validated with Zod. It also enforces timeouts, retries, request limits, and security headers. The API key stays on the server. A labeled deterministic path keeps the demonstration available during provider outages.

Charts, diagrams, and widgets are serialized as portable assets with editable JSON specifications and static SVG or Markdown fallbacks. The production app is packaged in a multi-stage Docker image and deployed as one same-origin service on Render.

### How GPT-5.6 is used

GPT-5.6 performs the work that requires interpretation. It researches the web with a preference for primary sources, handles bounded editorial tasks left inside the draft, returns validated specifications for computed media, identifies local findings, extracts the argument spine, maintains issue discussions, and plans document-wide revisions from the editable brief and the writer’s corrections.

Generated images use a GPT-5.6 editorial brief and accessibility metadata before the OpenAI image model creates the final asset.

### How Codex was used

Codex was the primary engineering collaborator. In the main build task, it operated the application, traced CodeMirror and persistence behavior, reproduced UX failures from screenshots, implemented the OpenAI and editor integrations, revised interactions after user testing, created the portable media pipeline, added safeguards and tests, deployed the service, and verified the public judge path.

The entrant set the product direction and made the consequential design decisions. The document opens first. Notes stay anchored to their source passages. Research inserts at the point of use. Model interpretations can be challenged. Prose changes require approval and include a diff. Rich formats export with Markdown and normal asset files.

### Challenges

CodeMirror virtualizes its document view, yet findings, previews, rendered tables, diffs, and widgets all need stable positions as the document changes. Keeping those elements attached to the right text required careful state mapping and custom editor decorations.

Live research posed a different problem. Web work takes time, and the finished result must be trustworthy and portable. Margin begins work after a pause, constrains the response schema, prefers primary sources, shows provenance, and waits for an explicit insertion. Charts and widgets also needed responsive controls in the editor and ordinary files on export.

### Accomplishments

- A complete writing workflow: create, open, rename, edit, review, research, discuss, revise, save, and export.
- Local findings that remain anchored to the prose while the document scrolls.
- An inspectable argument spine whose claims link to exact passages and accept writer corrections.
- Whole-document review with an editable purpose, reader, thesis, and voice brief.
- Research that precomputes after a pause and inserts exactly where requested.
- In-draft editorial tasks that run in the background and return reviewable diffs with source provenance when needed.
- Tables, charts, diagrams, editorial images, and genuinely interactive widgets with portable fallbacks.
- Reviewable issue discussions and explicit applied-change diffs.
- A server-only OpenAI boundary, deterministic fallback, 41 automated checks, production build, and public deployment.

### What we learned

AI becomes more useful to a writer when its work has a place and a record. A note belongs beside the sentence that prompted it. Research belongs where the evidence will appear. A proposed edit needs room for disagreement and a diff.

Portability disciplines the product. Every computed result must resolve to Markdown or a normal asset file. The draft remains useful after it leaves Margin.

### What’s next

Next steps include document collections with shared context, publication-aware style checks, citation refresh and staleness monitoring, richer keyboard-first table editing, export packages for static-site systems, and collaboration that preserves the same anchored, reviewable editorial model.

## Testing instructions

No account, API key, or payment is required.

1. Open [margin-m486.onrender.com](https://margin-m486.onrender.com) in a current desktop Chrome or Safari browser. A free Render instance may need a short cold start.
2. Choose **Apple’s Next CEO Is a Hardware Engineer** from the document-title menu.
3. Notice the reading indicator and anchored margin findings. Open **Review**, choose a claim in the argument spine to locate its exact basis, then choose **Correct** and revise Margin’s reading. Later claims become **Reconsider**; choose **Trace implications** to see the correction carried into a document-level plan.
4. Add an unprefixed `#[…]` instruction at the end of a paragraph, such as a request for a citation. Review the prepared inline diff, then choose **Apply edit** or **Discard**.
5. Scroll to a prepared `#[research …]` block. Inspect its sources, then choose **Insert** to replace the directive in place.
6. Change the prepared chart style or diagram direction and drag a slider in the widget preview.
7. Open a margin finding, choose **Discuss**, and respond to the diagnosis or proposal. Apply a proposed change and select the completed finding to inspect the diff.
8. Open **Context** to inspect discovered sources, then choose **Save Markdown** to export the document.

Live model-backed behavior is funded by the entrant. The included Apple walkthrough also has a labeled deterministic fallback, so the editor remains testable if the model service is temporarily unavailable.

## Suggested Devpost gallery

Use three clean 16:9 images without browser chrome:

1. **Hero — The document at the center.** The Ternus article with two anchored margin findings visible.
2. **Research becomes part of the draft.** A prepared sourced table immediately before insertion, showing the directive, preview, and Insert control.
3. **Delegation with a receipt.** An in-draft citation task with its source, unified diff, and Apply/Discard controls.

Suggested cover caption: **“Research in place. Editorial judgment in the margin. The draft remains yours.”**

## YouTube package

**Suggested title:** Margin — AI for writers who still want to be the author | OpenAI Build Week

**Suggested description:**

> Margin is a Markdown editor where GPT-5.6 researches ahead, leaves anchored editorial findings, and shows every proposed change for the writer to accept, revise, or dismiss. Built with Codex for OpenAI Build Week.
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
