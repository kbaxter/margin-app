# Margin

A focused, macOS-first Markdown editor where research and editorial judgment stay close to the draft.

Margin currently includes:

- A typography-first CodeMirror 6 writing surface.
- Markdown open, save, rename, and package export.
- Anchored Shift, Tension, and Open-thread observations.
- Per-finding discussion, proposed resolutions, and applied-change diffs.
- A document review with an editable brief and inspectable argument spine.
- Plain `#[…]` instructions for paragraph-scoped editorial tasks with reviewable diffs.
- Prefixed `#[…]` directives that prepare sourced research and computed media after a pause.
- Rendered tables, charts, diagrams, images, and interactive widgets.
- File and URL context with discovered-source provenance.
- Browser-local companion state across sessions.

## Run

```bash
npm install
npm run dev
```

The web app runs on `http://localhost:5173`. Its server-side API runs on `http://localhost:8787`. Open and Save work with real `.md` files. Browsers without native file-system pickers fall back to upload and download.

## OpenAI configuration

Copy `.env.example` to `.env` and set `OPENAI_API_KEY`. The key remains in the server process and is never exposed through a `VITE_` variable or written into a document.

Without a key, Margin runs a labeled deterministic demo for the Apple walkthrough. With a key, Challenge and Connect use GPT-5.6 Terra. Research uses GPT-5.6 with web search and schema-constrained results.

Plain `#[…]` instructions act on the paragraph where they appear. Margin prepares a proposed edit after the writer pauses, then shows a unified inline diff with Apply and Discard controls. Citation and fact-checking tasks use web search and include their sources.

The `research`, `chart`, `diagram`, `image`, and `widget` prefixes prepare sourced material and computed media. When a result is ready, Margin shows it beneath the directive. **Insert into draft** replaces the token with ordinary Markdown and durable source links.

The **Review** shelf builds an argument spine of three to seven consequential claims in document order. Each claim links to the exact passage that supports it. A writer can correct Margin’s interpretation, see which downstream claims need reconsideration, and ask GPT-5.6 to prepare a revision plan from the corrected reading. Margin does not change the prose during this process.

## Demo essays

Two fact-checked, long-form drafts are included for the Build Week walkthrough. Open either from the document-title menu. The frontier-model article includes a sourced `#[research …]` instruction. The Ternus article demonstrates all five computed formats: table, chart, diagram, image, and widget. Each directive is designed to precompute while you read and insert in place when ready.

- [Three Models, Three Product Philosophies](examples/three-models-three-product-philosophies.md) — GPT-5.6 Sol, Claude Fable 5, and Kimi K3 as competing product philosophies.
- [Apple’s Next CEO Is a Hardware Engineer](examples/apples-next-ceo-is-a-hardware-engineer.md) — what Apple’s Cook-to-Ternus succession says about products, services, and the company’s center of gravity.

## Production build

```bash
npm run build
npm start
```
