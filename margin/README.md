# Margin

A focused, macOS-first Markdown writing environment where context accumulates with the draft.

This checkpoint implements a working vertical slice from the locked Build Week PRD:

- a typography-first CodeMirror 6 writing surface;
- real Markdown open/save with native browser pickers and upload/download fallback;
- natural-language `#[…]` directives;
- pause-aware directive prefetch with an in-place, sourced research preview;
- one-click insertion that replaces the directive with portable Markdown;
- Challenge, Connect, and Research selection actions;
- a quiet ambient margin with Shift and Tension observations;
- a normally hidden context shelf;
- model-backed Challenge and Connect actions with structured responses;
- model-backed web research with schema-constrained sourced tables;
- a pause-aware ambient Shift/Tension/Open-thread scheduler;
- structured browser-local companion state across sessions.

## Run

```bash
npm install
npm run dev
```

The web app runs on `http://localhost:5173`; its server-side API runs on `http://localhost:8787`. Open and Save work with real `.md` files. Browsers without native file-system pickers fall back to upload and download.

## OpenAI configuration

Copy `.env.example` to `.env` and set `OPENAI_API_KEY`. The key remains in the server process and is never exposed through a `VITE_` variable or written into a document.

Without a key, Margin runs a clearly labeled deterministic demo for the Apple walkthrough. With a key, Challenge and Connect use GPT-5.6 Terra, while Research uses GPT-5.6 with web search and schema-constrained results.

Research directives begin preparing after the writer pauses. When the result is ready, Margin shows it directly beneath the directive; **Insert into draft** replaces the `#[…]` token with ordinary Markdown and durable source links.

The **Review** shelf also builds an argument spine: three to seven consequential claims in document order, each anchored to the exact passage that supports it. A writer can correct Margin’s interpretation, see which downstream claims need reconsideration, and ask GPT-5.6 to trace that correction into a reviewable revision plan without changing prose automatically.

## Demo essays

Two fact-checked, long-form drafts are included for the Build Week walkthrough. Open either from the document-title menu; the frontier-model article includes a sourced `#[research …]` instruction, while the Ternus article demonstrates all five computed formats—table, chart, diagram, image, and widget. Each directive is designed to precompute while you read and insert in place when ready.

- [Three Models, Three Product Philosophies](examples/three-models-three-product-philosophies.md) — GPT-5.6 Sol, Claude Fable 5, and Kimi K3 as competing product philosophies.
- [Apple’s Next CEO Is a Hardware Engineer](examples/apples-next-ceo-is-a-hardware-engineer.md) — what Apple’s Cook-to-Ternus succession says about products, services, and the company’s center of gravity.

## Production build

```bash
npm run build
npm start
```
