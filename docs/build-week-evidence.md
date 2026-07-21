# Build Week evidence record

This file records the build history, the division of work between the entrant and Codex, and the runtime use of GPT-5.6. Complete the remaining submission fields before the deadline.

## Required identifiers

- Primary Codex `/feedback` Session ID: `019f7e17-9b84-73b2-9a1d-76a9c7b6fa90`
- Repository URL: [github.com/kbaxter/margin-app](https://github.com/kbaxter/margin-app)
- Initial repository commit: `5d05e4943c5e275838639309716bd1127cd59727` — July 20, 2026 at 5:01:28 PM PDT
- Final tested code commit: `8e4ba48a9f71532cb28ea3e9d4889f90323384d7` — July 20, 2026 at 9:53:35 PM PDT
- Live deployment documentation commit: `8428800f324d9b7fd964c5e094d5f8a09a8312fb` — July 20, 2026 at 5:27:52 PM PDT
- Live demo URL: [margin-m486.onrender.com](https://margin-m486.onrender.com)
- Public YouTube demo: **ADD BEFORE SUBMISSION**

## Entrant attestation

- [x] Margin was newly created during the July 13–21, 2026 submission period. No version of Margin existed before July 13, 2026.

## Work evidenced in the primary Codex build thread

The primary thread records implementation, operation, visual inspection, user testing, and revision of the following submission features:

- live OpenAI-backed research and a labeled credential-free demo provider;
- pause-aware pre-execution of `#[…]` directives;
- paragraph-scoped editorial tasks with automatic routing, sourced inline diffs, Apply, and Discard;
- inline insertion that replaces the directive with Markdown and source captions;
- natural-language table, chart, diagram, image, and widget formats;
- rendered and editable Markdown tables;
- responsive chart and diagram layout and interactive native widgets;
- new/open/rename/save document workflows and portable asset packages;
- two long-form sourced demonstration articles;
- ambient local findings anchored to document scroll position;
- visible analysis status while findings and document review are prepared;
- inferred purpose, reader, thesis, and voice plus whole-draft editorial notes;
- an argument spine whose claims link to exact passages, accept writer corrections, and expose downstream dependencies;
- editable document briefs and document-wide revision proposals;
- per-finding discussion, refinement, dismissal, resolution, and visible applied diffs;
- add/remove file and URL context plus discovered-source provenance;
- a restrained Margin mark and an application-wide sans-serif visual system;
- API rate limits, request timeouts, security headers, deterministic judge-path tests, and deployment packaging;
- judge-facing README, submission copy, evidence record, deployment runbook, and video script.

## Where Codex accelerated the work

- **Repository comprehension:** traced CodeMirror decorations, React state, persistence, server routes, and computed asset serialization across an unfamiliar codebase.
- **Reproduction:** used screenshots and direct browser operation to reproduce issues such as fixed findings, malformed controls, non-interactive widgets, and chart/diagram overflow.
- **Implementation:** produced scoped patches spanning editor extensions, rendering, API schemas, interaction state, styles, tests, and deployment configuration.
- **Verification:** repeatedly ran unit tests, type-checks, production builds, and focused browser interactions after revisions.
- **Product iteration:** converted detailed writer feedback into implementable interaction models while preserving the product invariants.

## Human product, engineering, and design decisions

The entrant made and directed the consequential choices:

- Margin opens as a writing application with the document in focus.
- Authored prose must never be silently replaced.
- Findings belong beside and scroll with the passage that caused them.
- Document-level review and local margin notes serve separate editorial purposes.
- Discussion belongs to an issue, where it can refine both diagnosis and proposal.
- Research must precompute after a pause and insert where requested.
- Sources should read like intentionally authored inline captions.
- Markdown should remain visible; rendered tables and media should appear only where they improve comprehension.
- Computed media must have portable Markdown references and static fallbacks.
- The visual language should feel restrained, typographic, and native to a serious macOS writing tool.

## How GPT-5.6 is meaningfully used

The runtime code explicitly uses GPT-5.6 models for:

1. **Research:** GPT-5.6 with web search and schema-constrained sourced results.
2. **Editorial observation:** GPT-5.6 Terra for Challenge, Connect, and ambient Shift/Tension/Open-thread findings.
3. **Issue discussion:** GPT-5.6 Terra maintains evolving issue and proposal state across writer responses.
4. **Document review:** GPT-5.6 Terra infers the working brief, extracts a three-to-seven-step exact-anchored argument spine, and provides whole-draft structural, development, tension, and style notes.
5. **Revision planning:** GPT-5.6 Terra proposes reviewable document-wide changes against an editable brief, the extracted argument, and authoritative corrections supplied by the writer.
6. **Computed media:** GPT-5.6 produces validated chart, diagram, retrieved-image, and safe widget specifications.
7. **Image planning:** GPT-5.6 prepares the editorial brief and accessibility metadata before generation by the OpenAI image model.

The model outputs use Zod-backed Structured Outputs and are normalized before they enter the editor. Writer-provided context is passed to the model as reference material and is isolated from application instructions.

## Repository evidence checklist

- [x] Primary `/feedback` Session ID recorded without diagnostic-log upload and added above and to the submission package.
- [x] Initial and final tested commit timestamps fall inside the documented development period.
- [x] README links to this record.
- [x] Repository is public and includes the MIT license.
- [x] Third-party libraries and content are disclosed.
- [x] New-project attestation confirmed by the entrant.
- [ ] Public demo and video point to the final tested commit.
