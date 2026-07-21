# Devpost submission draft

## Project name

Margin

## Track

Work & Productivity

## One-line description

Margin is a Markdown writing environment where GPT-5.6 researches ahead, leaves precise editorial notes beside the relevant prose, and proposes visible changes without taking authorship away from the writer.

## What we built

Most AI writing products move the work into a chat box. Margin starts from the opposite premise: the document should remain the primary interface, and AI should behave more like an excellent editor in the margin.

Writers work in a calm, typography-first Markdown editor. As the draft develops, GPT-5.6 identifies consequential shifts, tensions, and open threads and anchors each observation to the passage that caused it. A document review separately infers the draft’s purpose, intended reader, thesis, and voice, then offers whole-draft notes. Writers can edit that brief, discuss any local finding, push back on the diagnosis, refine the proposed resolution, dismiss it, or apply a concrete change with a visible diff.

Margin also introduces `#[…]` directives for research and computed media. A writer can ask for a sourced table, chart, diagram, image, or interactive widget directly in the prose. Margin begins preparing the result after the writer pauses. When it is ready, one click replaces the directive in place with ordinary Markdown and portable assets, including concise inline source captions and static fallbacks.

The result is an AI-assisted writing environment whose exit format is still Markdown and whose author is still the writer.

## How GPT-5.6 is used

GPT-5.6 is the editorial and research engine behind Margin. It performs web research with primary-source preference, returns schema-constrained artifact specifications, produces local and document-level editorial findings, maintains evolving issue discussions and proposals, and plans document-wide revisions against an editable brief. GPT-5.6 also prepares editorial image briefs before the OpenAI image model generates an asset.

These are not decorative calls: they create the core product state that distinguishes Margin from a conventional Markdown editor.

## How Codex was used

Codex was the primary engineering collaborator. It inspected and operated the running application, traced editor and persistence behavior, reproduced issues from screenshots, implemented the OpenAI and CodeMirror integrations, revised UI interactions, created portable chart/diagram/widget renderers, and continuously verified the application with tests, production builds, and browser checks.

The entrant directed the key decisions: keep the document primary, prohibit silent rewrites, anchor notes to source passages, make issue discussion refine diagnosis and proposal, insert research where requested, preserve intentional inline sourcing, and ensure every richer format has a portable Markdown representation.

## Testing instructions

1. Open [margin-m486.onrender.com](https://margin-m486.onrender.com) in a current desktop Chrome or Safari browser.
2. Choose **Apple’s Next CEO Is a Hardware Engineer** from the document-title menu.
3. Wait for the reading indicator and open **Review** when its count appears.
4. Find a prepared `#[research …]` block and choose **Insert**.
5. Change the prepared chart style or diagram direction.
6. Open a margin finding, discuss it, and apply the proposed change to inspect the diff.
7. Open **Context** and add a URL or small text file.
8. Save the document as Markdown.

No account or payment is required. Live model-backed behavior is funded by the entrant; the included Apple walkthrough also has a clearly labeled deterministic fallback.

## Submission links

- Working project: [margin-m486.onrender.com](https://margin-m486.onrender.com)
- Code repository: [github.com/kbaxter/margin-app](https://github.com/kbaxter/margin-app)
- Public YouTube demo: **ADD URL**
- Primary Codex `/feedback` Session ID: **ADD ID**

## Third-party disclosure

Margin uses React, CodeMirror, Express, the official OpenAI JavaScript SDK, Zod, Lucide, TypeScript, and Vite. The demonstration documents cite their factual sources. Generated graphics are labeled and stored as document assets. No copyrighted music will be used in the submission video.
