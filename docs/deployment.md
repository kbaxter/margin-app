# Public deployment runbook

Margin is packaged as one Node service: the production server serves the Vite bundle and same-origin `/api` routes. `render.yaml` configures a Docker-based Render web service rooted at `margin/`.

## Before deployment

1. Push the repository to GitHub or GitLab.
2. Keep the repository private and share it with `testing@devpost.com` and `build-week-event@openai.com`, or make it public and add the entrant’s chosen license.
3. Confirm `margin/.env` is not tracked. Never copy its value into the repository, Dockerfile, Blueprint, screenshots, or video.
4. Run:

```bash
cd margin
npm ci
npm run verify
```

## Render Blueprint deployment

1. In Render, create a new Blueprint and connect the repository.
2. Render reads the root `render.yaml`, builds `margin/Dockerfile`, and exposes one web service.
3. Enter `OPENAI_API_KEY` when the Blueprint prompts for the unsynchronized secret.
4. Keep the configured GPT-5.6 model values unless the final tested code changes.
5. Wait for `/api/health` to pass before opening the generated `onrender.com` URL.
6. Record the live URL and deployment commit in the README and submission files.

For judging, use an instance that stays awake during normal evaluation. Warm any suspendable service before recording and upgrade it for the judging period.

## Clean-browser smoke test

Use a private window or fresh browser profile with no existing Margin local storage.

- [ ] `/api/health` returns HTTP 200 with `configured: true` and `providerAvailable: true`.
- [ ] `/` loads without mixed-content or console errors.
- [ ] The Ternus document opens from the title menu.
- [ ] Analysis status appears and document review becomes available.
- [ ] A research block reaches ready state and inserts in place.
- [ ] A plain in-draft task reaches ready state, shows a sourced diff, and applies or discards cleanly.
- [ ] Chart style and diagram direction selectors respond.
- [ ] The inserted widget slider updates its computed value.
- [ ] A finding discussion returns a response and proposal.
- [ ] Applying a proposal highlights the changed range.
- [ ] File and URL context can be added and removed.
- [ ] Save Markdown downloads or writes a valid `.md` file.
- [ ] The responsive layout remains usable at 1280 × 720.
- [ ] No secret, stack trace, or raw provider error appears in the UI.

## Operating safeguards

- The API key stays in the server process.
- AI endpoints have separate per-IP generation, analysis, and interaction budgets.
- OpenAI calls have bounded retry and timeout settings.
- Request payloads and structured model outputs are validated.
- The deterministic demo keeps the judge walkthrough available and labels every fixture as demo data.

Monitor request volume and OpenAI credit usage during judging. Do not rotate or remove the API key until after August 5, 2026 at 5:00 PM PDT.

## Final submission fields

- [x] Live URL added to root README.
- [x] Live URL added to Devpost description.
- [ ] Testing instructions contain no login unless the deployed site actually requires one.
- [ ] Deployment commit matches the submitted repository commit.
- [ ] Service remains free to judges through the end of judging.
