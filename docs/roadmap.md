# Margin roadmap

Margin is evolving from a strong single-document writing surface into a durable editorial system whose understanding compounds across sessions and documents. This file is the canonical, versioned roadmap; GitHub issue [#1](https://github.com/kbaxter/margin-app/issues/1) tracks execution.

## Product invariants

1. Markdown remains the authored artifact. Companion state never silently becomes prose.
2. The writer remains in control. AI edits require review and acceptance.
3. Margin says fewer, better things.
4. Anchors are the shared passage-identity primitive.
5. Durability precedes intelligence.
6. Sources and evidence retain provenance; URLs, locators, and quotations are never invented.
7. Markdown and normal assets remain useful outside Margin.
8. Interaction stays tied to a document, passage, finding, claim, or review—not a global chat sidebar.
9. Model boundaries use structured outputs and validation.
10. Every pull request leaves `npm run verify` passing.

## Releases

| Release | Issues | Outcome |
| --- | --- | --- |
| 0.2 Durable Foundation | [#2](https://github.com/kbaxter/margin-app/issues/2)–[#4](https://github.com/kbaxter/margin-app/issues/4) | Documents retain independent editorial state; passage identity survives normal editing and reopen. |
| 0.3 Claims & Evidence | [#5](https://github.com/kbaxter/margin-app/issues/5)–[#7](https://github.com/kbaxter/margin-app/issues/7) | Margin tracks consequential claims, checks evidence, and notices stale support. |
| 0.4 Margin Library | [#8](https://github.com/kbaxter/margin-app/issues/8)–[#9](https://github.com/kbaxter/margin-app/issues/9) | Project and corpus context is searchable; Connect finds meaningful prior relationships. |
| 0.5 Revision Intelligence | [#10](https://github.com/kbaxter/margin-app/issues/10)–[#11](https://github.com/kbaxter/margin-app/issues/11) | Review becomes a controlled Revision Pass and learns from editorial decisions. |
| 0.6 Execution Layer | [#12](https://github.com/kbaxter/margin-app/issues/12) | Background model work is scheduled, cached, cancelled, and invalidated coherently. |

## Delivery rules

- One implementation issue per branch and normally one issue per pull request.
- Architecture documentation changes with the code.
- Domains are extracted incrementally as touched; no preliminary rewrite of `App.tsx` or `server/index.ts`.
- Focused domain tests accompany behavior changes.
- Before merge, run `npm ci` and `npm run verify`, then manually exercise changed UI behavior.
- Meaningful implementation discoveries belong in `docs/findings/`.

## Definition of success

A writer’s documents, claims, sources, disagreements, corrections, and accepted or rejected editorial decisions accumulate into a durable local editorial system. Margin remembers what a claim meant, what supported it, when support became stale, where related ideas appeared, and how the writer responds to intervention—while Markdown remains ordinary portable prose and no AI edit becomes authored text without the writer’s choice.
