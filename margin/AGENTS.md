# Margin development guide

Margin is a writing application first. Intelligent features must add leverage without interrupting authorship.

## Product invariants

- Open directly into a quiet, usable document.
- Never require metadata, setup questions, templates, or prompt prework before writing.
- Never silently replace or rewrite authored prose.
- Challenge, Connect, and ambient findings are observations, not generated copy.
- Research stays visibly computed until the writer freezes it.
- Freeze produces ordinary, durable Markdown with usable source links.
- Prefer no finding to a generic one. Show no more than three unresolved ambient findings.
- Keep the context shelf flat, normally hidden, and provenance-first.
- Avoid chat UI, avatars, assistant labels, celebratory motion, gradients, and generic dashboard components.
- Typography, focus behavior, undo, keyboard access, and file safety are product features.

## Architecture

- `src/` contains the React + CodeMirror client.
- `server/` contains the server-only OpenAI Responses API boundary.
- Never expose `OPENAI_API_KEY` through a `VITE_` variable or client code.
- Structured model results must be schema-constrained and validated before entering UI state.
- The app must remain writable and exportable when model services fail.
- Demo behavior must be labeled `demo`; never present fixture data as live research.

## Commands

```bash
npm install
npm run dev
npm run build
npm start
```

Before committing, run `npm run build`. When API behavior changes, also exercise `/api/health`, `/api/observe`, and `/api/research` without a key to preserve the credential-free demo path.
