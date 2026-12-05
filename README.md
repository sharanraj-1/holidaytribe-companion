# Holiday Tribe Companion (prototype)

An offline-first, mobile-first PWA for the post-payment travel experience: itinerary and vouchers, SOS support with Avni (AI companion) and human escalation, booking edits with price confirmation, post-service feedback, evening briefs, and a Captain Console that simulates the human operator side.

It implements `holidaytribe-intel/PRD.md` against `holidaytribe-intel/TECHNICAL_ARCHITECTURE.md`. **It runs with `npm run dev` and zero external API keys.** All data is mock data built into the app; Avni and SMS are mocked.

## Quick start

```bash
cd holidaytribe-intel/prototype
npm install
npm run dev          # http://localhost:3000
```

Sign in with the demo traveller (tap "Use the demo traveller", code `123456`).

Real offline caching needs the production build, because the service worker is disabled in `next dev`:

```bash
npm run demo         # next build && next start, then open http://localhost:3000
```

Other scripts: `npm run lint`, `npm run typecheck`, `npm run icons` (regenerate PWA icons).

Requirements: Node 18.17+ (developed on Node 24).

## Demo guide (10 minutes)

Open two browser tabs on the same device: the **traveller app** at `/` and the **Captain Console** at `/captain`. They share the browser's IndexedDB, so what you do in one appears live in the other. The **Simulation Panel** at `/demo` (also the flask icon in the app header) holds the demo controls.

### Flow 1: support escalation with offline fallback
1. Console tab: set "Ops mode for new cases" to **Manual**.
2. App tab: Avni tab, tap "My driver hasn't shown up at the airport" (or tap **SOS**, then "I am stranded or unsafe").
3. Avni triages **Sev 1**, opens a case, shows an SLA timer with Call and Track buttons.
4. Console tab: a Sev-1 notification fires. Open the case: traveller, Avni's triage summary, history. Click **Acknowledge**, post an update, **Resolve** with compensation. The traveller's tracker (Received, Captain on it, Supplier contacted, Fixed) updates live.
5. Auto-escalation: in `/demo`, inject a Sev-1 case and press **Captain unreachable**. The tracker shows the case escalating to the duty manager (60 s), and "Nobody answers" plus "+5 min" escalates on to the senior lead.
6. Offline: in `/demo` turn on **Simulate offline mode** (or use airplane mode on a real device). Tap SOS: you get **Send SOS SMS** (pre-filled keyword and booking ID), **Call 24x7**, the hotel address in local script and local emergency numbers. Messages typed to Avni queue ("Queued, not sent yet"), Sev-3 questions are still answered from the saved trip pack, and everything syncs when you go back online.

### Flow 2: booking edit with price-change confirmation
1. More, **Edit booking**, Room upgrade, the Ubud stay, Pool Villa, **Check price**.
2. Availability check, then the price card: old price, new price, difference (+INR 18,400), refundability, a **15-minute hold timer**, and exactly what changes in the Promise Lock.
3. **Confirm and pay INR 18,400** (explicit tap; never automatic; the payment is a demo and no money moves). Or **Decline**.
4. The Captain applies it (scripted after a few seconds, or in the Console's **Booking edits** tab when ops mode is Manual: Approve and apply, or Deny with a reason). The Promise Lock, day card and hotel voucher (now v2) update, and the change is written to the trip timeline.
5. Try the other paths: Date shift (refused, with the supplier cut-off explained), Family Suite (sold out), Cancel a service (penalty, refund, refund timeline, Visa Protect eligibility), Activity swap (negative difference becomes a refund), and `/demo` "Expire open price holds" (the 15-minute rule).

### Flow 3: post-service feedback
1. Trip home, **Demo clock**, tap **On trip**.
2. A "How was ...?" card appears for the service that just ended. Tap **Not good**, pick tags, add a comment, **Send feedback**.
3. A **Sev 2 case** opens with a 2-hour recovery SLA and a link to the tracker. Thumbs-up just records highlights.
4. Offline, the same flow stores the rating and says "Saved on your phone" (it does not claim success), then sends on reconnect.

Also try: time-warp to 8 pm in `/demo` (evening brief is delivered with a mock SMS notice), the Last evening phase ("Thank your Captain" review with verified badge, hidden while a Sev-1/2 is open), the family share link (`/share`, opens read-only at `/f/<token>`), and the referral link (`/r/<code>`).

## What is built

| Area | Screens and behaviour |
|---|---|
| Login and onboarding | Email or phone, demo OTP, welcome screen with Captain card and "what happens next" |
| Trip Home | Countdown or "Day N of 8", readiness bar, Captain card with hand-off, open cases, feedback prompt, evening brief teaser, offline trip pack card, day cards, quick actions, demo clock |
| Day View | Per-day timeline: times, driver with tap-to-call, address in local script (copy and "show big"), meals with veg flag and included/not included, voucher links, static weather, "Already paid" full-screen card, 24x7 number on every card, rate button |
| Vouchers | List with offline status, detail with QR, reference, contact, address, stored voucher document (a blob in IndexedDB), pending state with "ask my Captain" |
| SOS and Support | Persistent SOS button, severity picker, location attached when allowed, Avni chat with triage badge, escalation card with live SLA timer, human handoff, offline fallback panel |
| Case tracker | Four-step "we're on it" tracker, owner and ETA per step, visible auto-escalations, SLA countdown, written resolution with compensation, thumbs rating after closure |
| Booking Edit | Request form, availability check, price confirmation card, 15-minute signed hold, decline, applied state, refund tracker, cancellation policy |
| Feedback | One-screen thumbs, tags, comment; thumbs-down opens Sev 2; offline queue; thank-you |
| Evening Brief | Tomorrow's pickups and drivers, weather, meals, what to carry, already-paid reminder, push delivery state, SMS fallback preview |
| Readiness Checklist | Six categories with green/amber/red detail, plus the traveller's to-dos |
| Also | Promise Lock (matches / something is missing), Captain and emergency contacts, trip timeline, thank-your-Captain review, family share link, referral link |
| Forex `/forex` | INR, USD or EUR to IDR converter with swap, quick-reference cards, ATM, changer and card-vs-cash tips. Static prototype rates, labelled as such |
| Things to do `/activities` and Day View | "Things to do nearby" under each day and a full list by area. "Add to trip" saves a request on the device and opens a sheet saying the Captain will check availability. Already-booked experiences (Tegalalang, Tirta Empul, Uluwatu and Kecak) are deliberately not on sale |
| See it first (Day View) | Four video cards per day (What to expect, Hidden gems, Food guide, Cultural tips). Each opens a YouTube search for that place in a new tab |
| Side quests `/quests`, Trip Home, Day View | Suggestions by trip type (family, couple, solo, friends), "For you" plus pills for the other types, a trip-type badge with a change sheet, and 2-3 location-relevant quests on each Day View |
| Plan a surprise `/surprise` | Occasion cards, form with validation, request list. Promoted on Trip Home before departure |
| Memories `/memories` | Take photo, take video, upload; per-day tabs and Full trip; select mode; reel studio (style and music), canvas reel preview with watermark, real video export (Download) and Share; photos and reels stored in IndexedDB |
| Split expenses `/splits` | Group from the booking plus friends, add expense (equal, exact, percent, shares), category chart, balances, simplified who-owes-who, settle up, share summary. Children's balances roll into a guardian |
| Avni voice (Help) | Mic button (browser speech recognition), editable transcript with optional auto-send, speaker button to read replies aloud (speech synthesis) |
| **Captain Console** `/captain` | Case queue with severity badges and SLA, new Sev-1/2 alert (toast, beep, title), case detail (traveller, Avni triage summary, conversation, history), Acknowledge, Assign to me, Supplier contacted, Escalate, Post update, Resolve, booking-edit approval panel |
| **Simulation Panel** `/demo` | Offline toggle, trip phase and time-warp, ops mode, inject a Sev 1-4 case, make the Captain unresponsive, skip SLA time, expire price holds, reset data |

## Brand, theme and fonts

- **Logo and icons:** the official Holiday Tribe wordmark (`public/brand/logo-white.webp`) is used in the always-dark header, the login hero, the Captain Console and the public share pages. `public/brand/icon.png` is listed in the PWA manifest. The installable 192 and 512 icons (`npm run icons`) are upscaled from the 96 px brand icon, so they are slightly soft. Supply a larger or vector original to sharpen them.
- **Fonts:** Inter for body copy and Plus Jakarta Sans for headings, loaded with `next/font/google` (the closest free match to Instagram's UI type).
- **Colour:** CSS variables in `app/globals.css` flip between light and dark (`class` strategy via `next-themes`, default follows the device). Light: #FAFAF9 background, #FFFFFF cards, #0F0F0F primary. Dark: #0A0A0A background, #1A1A1A cards, white primary. Teal #00E8E4 and green #00FF9D are the accents, gold #C4956A the warm accent, severity colours unchanged.
- **Always dark:** the app header and the Captain Console. The console uses its own blue-black variant (`.ops-theme`). Voucher QR codes stay black on white in both themes so they scan.
- **Photos:** Bali photos come from the free Unsplash CDN through `next/image` (`images.unsplash.com` is allowed in `next.config.mjs`). If a photo cannot load (offline), the dark base shows and text stays readable. They are not in the offline trip pack.

## Tech stack

Next.js 14 (App Router) and TypeScript (strict), Tailwind CSS with shadcn/ui-style components (Radix Dialog and Slot, cva), Dexie.js (IndexedDB), Workbox via `@ducanh2912/next-pwa`, zustand, zod, sonner, next-themes, qrcode.react, lucide-react. Everything is free and open source.

Deviations from the architecture document, deliberately:

| Architecture doc | Prototype |
|---|---|
| Supabase (Postgres, Auth, Realtime, Edge Functions, Storage) | Not used by default. `lib/supabase/client.ts` is a client factory that returns an in-bundle mock when `NEXT_PUBLIC_SUPABASE_*` is unset. Auth is a mock OTP. Edge Functions are Next.js route handlers in `app/api`. Realtime is Dexie `liveQuery`. |
| Claude API for Avni | Mock: pre-written replies chosen by keyword matching (`lib/avni`). No AI key. |
| Twilio SMS | Mocked: the UI says "SMS would be sent". The SOS button also opens the device SMS app pre-filled, which is the device's own SMS, not a gateway. |
| shadcn CLI | Components are hand-written in shadcn style under `components/ui`. |
| `/case/[id]` route | `/case?id=` so one static page can be cached for offline use. |
| `/captain` as the traveller's Captain card | `/captain` is now the Captain Console (ops). The traveller's page is `/contacts`. |

## Architecture

```
app/
  (auth)/login            sign-in and onboarding
  (app)/...               traveller app shell (auth-guarded): /, /day/[n], /vouchers, /voucher/[id], /help,
                          /case, /edit, /feedback, /brief, /checklist, /promise-lock, /contacts, /review,
                          /share, /timeline, /more
  (ops)/captain, /demo    Captain Console and Simulation Panel (no traveller login)
  f/[token], r/[code]     read-only family view, referral landing
  api/                    route handlers: avni/chat, cases, sync, edit-request, share, health
components/               ui (shadcn-style), shell, trip, support, console, shared
lib/
  types.ts                domain types mirroring the 14-table schema (prototype extensions marked `ext:`)
  mock/tripData.ts        the seeded Bali 7N/8D trip (deterministic IDs)
  offline/                Dexie schema, sync queue, trip pack
  data/                   repository, bootstrap, live-query hooks, actions, console and demo actions
  sim/                    simulated ops team (state-driven, catches up after reload or time-warp)
  avni/                   triage and mock replies (shared by server and offline client)
  server/                 handlers, edit pricing engine, HMAC signing (route-handler only)
  api/                    zod contracts shared by client and server, typed fetch client
```

**Offline-first read path:** every screen reads from IndexedDB through `useLiveQuery`; the network is only used to refresh. **Write path:** write to IndexedDB, then to the sync queue, then flush to `/api/sync` if online. Functions return what actually happened (`synced` or `queued`), so the UI never claims success for something that has not reached the server. Conflict rules follow the architecture doc: feedback and Promise Lock are client-wins, messages append-only, cases server-wins.

**Stateless backend:** the route handlers hold no state, so Vercel works with no database. Case IDs are client-generated (retries are idempotent). A price quote is bound to its price and hold expiry by an HMAC-signed token, so the confirm endpoint can reject expired or tampered quotes without storing anything.

**Reachability:** the network status is the browser online event plus a `/api/health` probe every 20 s, so "wifi but no data" is treated as offline.

## Mocked, real, and missing

| Component | Status |
|---|---|
| IndexedDB schema, offline reads, sync queue, trip pack (voucher blobs, cached pages), service worker | **Real** (verified with a real network cut-off in Chrome) |
| Case SLA timers, auto-escalation, case tracker | **Real logic**, driven by timestamps. The ops responses themselves are simulated or done by hand in the Console. |
| Price quote signing, 15-minute hold, expiry rejection | **Real** (server-verified) |
| Avni | **Mock** (keyword matching; promote-never-demote severity rule implemented) |
| Availability, pricing, supplier cancellation terms | **Mock** rules in `lib/server/editEngine.ts` |
| Payment and refunds | **Mock**: no money moves; the UI says so |
| SMS gateway, push notifications | **Mock**. Evening-brief delivery is an in-app toast plus a stored SMS preview. No Web Push. |
| Authentication | **Mock** OTP |
| Weather | **Static** per day |
| Forex rates | **Static** (1 INR = 195 IDR, 1 USD = 15,800, 1 EUR = 17,200), labelled "not live" in the UI |
| Add-ons, side quests, surprises, "pro HD reel" requests | **Saved on the device only** (IndexedDB `requests`). No Captain is notified and nothing is booked or charged. The sheets say so. |
| Activity, side-quest and video content | **Mock**: prices, ratings, distances and venue names are illustrative. Video cards link to YouTube searches because no vetted video IDs exist |
| Memories, reels | **Real** on-device: photos and videos are stored as blobs, the reel is drawn on a canvas, music is synthesised with WebAudio, and the file is recorded with MediaRecorder. The "full HD in 24 hours" edit is not a real service |
| Expense splits | **Real** on-device maths (whole paise, tested). Starts with four sample expenses that can be removed. No money moves |
| Voice | **Real** browser APIs (Web Speech). Needs Chrome, Edge or Safari with internet for dictation. Read-aloud usually works offline |
| Trip data, vouchers, drivers, phone numbers | **Seeded and fictional**. Phone numbers are placeholders. |
| Captain Console | **Same-device simulation**: it shares the traveller's IndexedDB. It is not a separate backend. |

## Known limitations

- **Reel export runs in real time** (a 20 second reel takes 20 seconds) and needs the tab in the foreground. Output is WebM (Chrome, Edge, Firefox) or MP4 (Safari); videos in HEVC (some iPhone clips) cannot be decoded by Chrome and are reported as skipped. Storage is the browser's quota, with a 150 MB cap per video.
- **Voice dictation** is not available in Firefox. Chrome and Edge send audio to their own speech service, so it fails offline and the app says so.
- **Forex, activities, side quests and video cards are mock content** (see the table above). Real rates and a booking backend are the next step.
- **Requests are not transmitted.** Add-on, surprise and pro-reel requests live on the device. Wiring them to the case system or the sync queue is the obvious next step.
- **The "Reset demo data" button wipes memories, reels, requests and expenses** along with the trip.
- **Trip members:** the splitter and the examples use the booking's travellers (Riya, Amit, Aarav, Kamala), not the placeholder names in the feature brief.

- **No real multi-device backend.** The Captain Console and traveller app only talk across tabs of one browser. "Simulate offline" blocks the traveller app's network calls only. The Console can still change a case while the traveller is "offline" (it writes to the shared database), and the traveller app will show that change immediately instead of on reconnect. A real build needs the Supabase tables, RLS policies and Realtime from the architecture doc.
- **Family share page** shows the originally seeded trip, not edits made in the app (the stateless server has no copy of them).
- **Referral tracking** is not implemented: the link opens a demo landing page and nothing is counted.
- **No Web Push or real SMS.** The evening brief is delivered as an in-app notification when the demo clock passes 8 pm.
- **Booking edits are agent-led catalog options**, not free text, because there are no supplier APIs. Offline edits are intentionally blocked (live pricing needed).
- **Date shifting** is always refused in the demo (the supplier cut-off is 5 days and the demo trip is at T-3 or later). The success path exists in the engine but is not reachable from the UI.
- **First load needs a connection** to fetch the app shell. After that, every screen works offline. Pages are cached after the trip pack is downloaded (automatic at T-24h, or tap "Download now"); the service worker is disabled in `next dev`.
- **Clock model:** the demo clock fixes "now" for the on-trip and last-evening phases and then ticks forward in real time. Captain shift hours (hand-off banner) use the real clock in IST.
- **Dependencies:** Next 14.2.35 is the version the architecture specifies; `npm audit` reports advisories against 14.x. Plan an upgrade before any production use. `@ducanh2912/next-pwa` is a community fork of next-pwa.
- **Not exercised:** the real Supabase client branch (no project), deployment to Vercel/Netlify (the build is deployment-ready but I did not deploy), real devices (tested in desktop Chrome with a mobile viewport).
- Two travellers' worth of data only (Riya Sharma); there is no multi-trip support, language switcher or push permission flow.

## Deployment

The build is a standard Next.js 14 app with no required environment variables.

**Vercel:** import the repo, set the root directory to `holidaytribe-intel/prototype`, framework preset Next.js, deploy. Optionally set `QUOTE_SIGNING_SECRET` to a long random string.

**Netlify:** use the Next.js runtime (`@netlify/plugin-nextjs`), base directory `holidaytribe-intel/prototype`, build command `npm run build`.

The route handlers are stateless, so serverless deployment works as is. The generated `public/sw.js` and Workbox files are created by `npm run build` and are gitignored.

## Verification performed

Automated browser runs (Playwright driving Chrome, scripts in `e2e/`) against both `next dev` and the production build covered: login and onboarding; Avni Sev-1 triage, case tracker through resolution; offline SOS panel, queued chat, offline Sev-3 answer, sync on reconnect; booking edit quote, confirm, apply, Promise Lock and voucher updates, unavailable path, negative-difference refund; feedback thumbs-down opening a Sev-2 case, offline feedback queueing; Captain Console acknowledging, updating and resolving a case across two tabs, and approving a booking edit; auto-escalation to duty manager and senior lead; time-warp delivering the evening brief; last-evening review gating and submission; production service worker with a real network cut-off (home, day cards, vouchers with QR and stored document, contacts, Promise Lock, Avni all load; booking edit blocked with an explanation; unvisited routes fall back to `/offline`); and a WCAG 2 A/AA axe scan of 13 screens (contrast issues found and fixed).

Not covered by automated tests: unit tests (none written), cross-browser, real-device touch behaviour, screen-reader walkthroughs, load and security testing. Handoff to Agent 10 (QA): see `e2e/README.md` and the offline sync and conflict rules in the architecture doc, which are the highest-risk areas.
