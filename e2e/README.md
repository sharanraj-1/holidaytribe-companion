# End-to-end scripts

Playwright browser scripts used to verify the three mandatory flows, the Captain Console, offline behaviour and accessibility. They are plain Node scripts (not a test runner) and print `STEP ...` lines, then `ERRORS: []` when the browser console stayed clean.

## Run

```bash
# one-off, outside the app's dependencies
npm install --no-save playwright-core axe-core

# terminal 1: production build for the service-worker test, or `npm run dev` for the others
MOCK_LATENCY=off npm run demo -- -p 3100        # or: MOCK_LATENCY=off npx next dev -p 3100

# terminal 2
CHROME_PATH="/path/to/chrome" BASE_URL=http://localhost:3100 node e2e/flow2-booking-edit.mjs
```

| Script | Needs | Covers |
|---|---|---|
| `flow1-avni-escalation.mjs` | dev or prod | Avni Sev-1 triage, escalation card, tracker through resolution |
| `flow1-offline-sync.mjs` | dev or prod | Simulated offline: SOS fallback, queued chat, offline answer, sync on reconnect |
| `flow2-booking-edit.mjs` | dev or prod | Quote, price card, confirm, apply, Promise Lock and voucher update, unavailable path |
| `flow3-feedback.mjs` | dev or prod | Thumbs-down opens Sev 2, offline feedback queue |
| `console-two-tabs.mjs` | dev or prod | Captain Console drives a case and approves an edit while the traveller app updates |
| `escalation-timewarp-review.mjs` | dev or prod | Auto-escalation chain, time-warp, brief delivery, review gating (resets demo data) |
| `offline-service-worker.mjs` | **prod build** | Real network cut-off with the service worker |
| `a11y-axe.mjs` | prod build | WCAG 2 A/AA scan of 13 screens |

Each script starts a fresh browser profile, so it begins with empty local data. The scripts use Windows' default Chrome path unless `CHROME_PATH` is set.
