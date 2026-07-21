# Margin

**A serious writing environment where AI behaves like an editor: beside the draft, accountable to sources, and always under the writer’s control.**

Margin is an OpenAI Build Week project for the **Work & Productivity** track. It combines a typography-first Markdown editor with ambient editorial findings, an inspectable argument spine, issue discussions, and `#[…]` directives that prepare sourced tables, charts, diagrams, images, and interactive widgets directly in the draft.

The product’s governing idea is simple: AI should help a writer see and develop the work without becoming the place where the writing happens.

## Judge links

These submission links identify the public build and its primary Codex build task:

- **Live demo:** [margin-m486.onrender.com](https://margin-m486.onrender.com)
- **Code repository:** [github.com/kbaxter/margin-app](https://github.com/kbaxter/margin-app)
- **Demo video:** _add public YouTube URL_
- **Primary Codex `/feedback` Session ID:** `019f7e17-9b84-73b2-9a1d-76a9c7b6fa90`

## Sixty-second judge path

1. Open the included **Apple’s Next CEO Is a Hardware Engineer** document from the title menu.
2. Notice the visible “Reading draft” / “Finding threads” state while Margin prepares local and document-level findings.
3. Scroll to a prepared `#[research …]` or `#[chart …]` block and choose **Insert**. The directive becomes ordinary Markdown with an intentional inline source caption.
4. Change a rendered chart style, edit a rendered table cell, or adjust an inserted widget. The document remains writable around the computed media.
5. Open **Review** to inspect Margin’s argument spine. Select a claim to locate its basis in the draft, then correct Margin’s reading and trace the consequences through later claims.
6. Open a local finding, choose **Discuss**, and push back on the diagnosis or proposal. Apply a proposed change to see the edited range and diff.
7. Open **Context** to add or remove files and URLs and inspect sources discovered during research.
8. Choose **Save Markdown**. Authored prose and frozen research remain portable Markdown; richer assets export beside it.

## Why Margin is different

- **The document stays primary.** There is no mandatory prompt, agent thread, or setup interview before writing.
- **AI observations remain reviewable.** Margin identifies tensions, shifts, open threads, and the document’s argument without silently rewriting prose. The writer can correct its reading before asking for changes.
- **Research becomes writing material.** `#[…]` directives precompute after a pause, then replace themselves in place with sourced Markdown or portable assets.
- **Disagreement is part of the workflow.** A finding can be discussed, refined, dismissed, resolved, or applied with a visible diff.
- **The exit is ordinary Markdown.** Margin’s intelligence accumulates around the draft without trapping the draft in Margin.

## Meaningful GPT-5.6 integration

Margin uses GPT-5.6 as product infrastructure, not decoration:

- GPT-5.6 Terra prepares restrained local observations, issue discussions, exact-anchored argument spines, inferred document briefs, whole-draft review, and revision proposals that honor writer corrections.
- GPT-5.6 with web search prepares publication-ready research and computed media from primary sources.
- Structured Outputs constrain every model-backed result before it enters editor state.
- Generated images use a GPT-5.6 editorial brief followed by the OpenAI image model.
- A clearly labeled deterministic demo path keeps the product writable and testable when model service is unavailable.

The server-side integration is in [`margin/server/index.ts`](margin/server/index.ts). The OpenAI API key is never exposed through the Vite client or saved into a document.

## How Codex contributed

Codex was the primary engineering collaborator throughout the Build Week implementation. It helped inspect and operate the running application, reproduce UX failures from screenshots and user testing, implement the CodeMirror and React behaviors, integrate GPT-5.6 Structured Outputs and web search, generate and revise portable artifact renderers, add production safeguards, and continuously run tests and production builds.

The entrant retained the key product and design decisions, including:

- keeping the writing surface primary and avoiding a global assistant chat;
- anchoring findings to exact document passages;
- requiring preview, discussion, and visible diffs before authored prose changes;
- making `#[…]` results replace their directives instead of accumulating in a separate results pane;
- using inline source captions rather than automatic endnotes;
- rendering only structures that materially benefit from rendering while keeping Markdown syntax visible;
- treating tables, charts, diagrams, images, and widgets as portable document assets;
- maintaining a restrained, sans-serif, macOS-oriented visual language.

The detailed evidence record and pre-existing-work attestation are in [`docs/build-week-evidence.md`](docs/build-week-evidence.md).

## Run locally

Requirements: Node.js 22 and an OpenAI API key for live model-backed behavior.

```bash
cd margin
cp .env.example .env
# Add OPENAI_API_KEY to .env
npm ci
npm run dev
```

The web application runs at `http://localhost:5173`; Vite proxies API requests to `http://localhost:8787`.

Without a key, Margin presents a labeled deterministic Apple demonstration. It never presents fixture data as live research.

## Verify the submission build

```bash
cd margin
npm run verify
```

This runs 28 unit and API smoke tests, type-checks the client and server, and produces the Vite production bundle.

## Production deployment

The repository includes a multi-stage Docker build and a Render Blueprint. The deployed service serves both the static application and same-origin API from one Node process.

See [`docs/deployment.md`](docs/deployment.md) for setup, environment variables, clean-browser smoke tests, and judging-period operating requirements.

## Repository map

- `margin/src/` — React, CodeMirror, persistence, Markdown, and artifact rendering.
- `margin/server/` — server-only OpenAI API boundary, validation, demo provider, and rate limits.
- `margin/examples/` — two long-form demonstration documents and their portable assets.
- `margin/Dockerfile` — production container.
- `render.yaml` — one-service hosted deployment definition.
- `docs/` — submission copy, evidence record, deployment runbook, and demo script.

## Submission materials

- [`docs/build-week-submission.md`](docs/build-week-submission.md) — Devpost-ready description and testing instructions.
- [`docs/build-week-evidence.md`](docs/build-week-evidence.md) — Codex/GPT-5.6 evidence and submission-period disclosure.
- [`docs/demo-script.md`](docs/demo-script.md) — narrated video plan under three minutes.
- [`docs/deployment.md`](docs/deployment.md) — public deployment and judge-access checklist.

## Third-party software and content

Margin is built with React, CodeMirror, Express, the official OpenAI JavaScript SDK, Zod, Lucide, TypeScript, and Vite. Package versions are locked in `margin/package-lock.json`; their licenses remain with their respective authors.

The included essays cite their factual sources. Generated editorial graphics are labeled and saved as document assets. The submission video should contain no copyrighted music and should avoid third-party logos or promotional imagery.

The repository is distributed under the included MIT license. If it is kept private during judging, grant access to both judging addresses listed in the deployment runbook.
