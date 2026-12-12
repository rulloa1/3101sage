# RoomSync Pro | 3101 Sage Operations Suite

> **What deploys to oyo.theroyeffect.com:** the OYO #90631 front desk app in
> [`frontdesk/`](frontdesk/), first built in Google AI Studio
> (thirtyone01sage.ai.studio). The deploy workflow builds `frontdesk/` with Bun
> and publishes it to GitHub Pages. The RoomSync Pro code below stays in the
> repo but is no longer deployed. The Desk Copilot needs `frontdesk/server.ts`
> running elsewhere; set the `VITE_API_BASE_URL` Actions variable to its URL.

A lightweight, enterprise-grade hotel operations management dashboard built specifically for **3101 Sage Rd, Houston, TX 77056** (The Galleria), connecting **Front Desk**, **Housekeeping**, and **Hotel Ownership** in real-time.

🌐 **Live Application:** [https://rulloa1.github.io/3101sage/](https://rulloa1.github.io/3101sage/)  
🏢 **Live OYO Property #90631:** [OYO Hotel & Apartments Houston Galleria](https://www.oyorooms.com/us/90631/?latitude=29.73487&longitude=-95.4666&locale=en)  
🇺🇸 **OYO US National Portal:** [https://www.oyorooms.com/us/](https://www.oyorooms.com/us/)

---

## ✨ Core Operational Features

- **Dual Operating Modes**:
  - **Front Desk Mode**: Comprehensive room cards grid with instant status overview, floor filtering, live cleaning stopwatches, and room editing.
  - **Housekeeping Mode**: Mobile-first, high-contrast, large touch targets designed for fast 1-tap operation on smartphones during room turnover rounds.
- **Bilingual Interface**: 1-click toggle between **English** and **Spanish (Español)** for seamless housekeeping team coordination.
- **Zero-Latency Real-Time Cloud Sync**:
  - Native browser `BroadcastChannel` for instant 0ms cross-tab synchronization.
  - Live sync across all front desk PCs, tablets, and housekeepers' phones through the RoomSync Cloudflare Worker, locked with the staff key (see `worker/README.md`). Until the Worker is deployed, the app falls back to a public `ntfy.sh` topic.
- **Walk-in Quick Matcher**: 1-click button displaying all immediately clean & inspect-certified rooms for walk-in arrivals.
- **Live Turnover Timers**: Real-time counter showing elapsed cleaning minutes for active rooms.
- **Shift Report Generator**: Formats a timestamped operational summary ready to copy into WhatsApp or daily management emails.

---

## 💼 Owner Pitch & Revenue Defense Tools

1. **Early Check-In Monetization Tool & Tracker**:
   - Captures $25–$35 early check-in fees for arrivals before 3:00 PM check-in policy.
   - Automatically assigns clean rooms, logs guest/reservation names, tracks daily fee totals, and marks rooms occupied in real time.
2. **Housekeeping 3-Point QC Inspection Modal (3.7★ Review Defense)**:
   - Enforces a mandatory 3-point checklist before certifying a room clean: (1) Fresh Bedding & Linens, (2) Sanitized & Restocked Bathroom, (3) AC Tested (70°F) & TV Remote Sanitized.
   - Designed to raise the current 3.7★ OTA rating and eliminate guest cleanliness complaints.
3. **1-Tap Handyman Maintenance Dispatch**:
   - Instantly drafts and sends formatted repair requests via **WhatsApp** or **SMS** with room number, bed category, and reported issue.
4. **Direct Booking Keycard Sleeve & Wi-Fi Slip Generator**:
   - Prints a branded card sleeve with Wi-Fi login (`Sage_Guest_Free`), front desk extension, a 10% discount incentive to book directly and bypass 18% OTA commissions, and a credit card chargeback disclaimer (*"Charges will appear as PARC HOTEL / STELLAR STAY / OYO 90631"*).
5. **Interactive Financial ROI Calculator & Verified On-Site Evidence**:
   - Embedded in the Audit tab, demonstrating an estimated **+$29,800+ in annual profit and commission savings** for the property owner.
   - Includes physical ground arrival photography documenting the **"PARC HOTEL"** garage check-in door alongside the building facade, suites, and courtyard pool to prove the 3-way brand conflict.

---

## 🛠️ Tech Stack & React Architecture

- **Frontend**: **React 18** + **Vite 6**
- **Styling**: **Tailwind CSS 3** with custom executive dot-matrix luxury theme & glassmorphism
- **Sync Engine**: Native browser `BroadcastChannel` (0ms multi-tab sync) + a staff-key WebSocket relay on a Cloudflare Worker (Durable Object) for cross-device sync
- **Deployment**: Automated **GitHub Actions** CI/CD pipeline deploying to **GitHub Pages**
- **Components Structure**:
  - `Header.jsx`: OYO brand badge, live clock, language toggle, view selector & tool launchers
  - `DeskView.jsx`: Responsive room turnover grid with active cleaning stopwatches
  - `HousekeepingView.jsx`: Mobile-first large touch-target cards for floor rounds
  - `AuditView.jsx`: Property brand audit, a dated OYO #90631 listing snapshot checked line-by-line against the building ([`src/constants/otaListing.js`](src/constants/otaListing.js)) & interactive ROI calculator
  - `EarlyCheckinModal.jsx`: Monetization tool collecting $25–$35 early fees
  - `HousekeepingQcModal.jsx`: 3-Point quality check checklist defending review ratings
  - `KeycardSleeveModal.jsx`: Printable direct booking Wi-Fi card slip
  - `EditRoomModal.jsx`: Custom status, notes chips, and 1-tap WhatsApp/SMS Handyman dispatch
  - `ShiftSummaryModal.jsx`: Formatted timestamped report with 1-click clipboard copy

---

## 🔔 After-hours arrivals (guest door page)

A single mobile page for guests who reach the front door after the desk has
closed — the QR code stuck on the door replaces the taped paper sign with phone
numbers. No login, no app.

- **Page**: [`arrival/index.html`](arrival/index.html) → `/arrival/` on the live
  site, e.g. **https://rulloa1.github.io/3101sage/arrival/**
- **QR code**: [`qr/arrival-qr.svg`](qr/arrival-qr.svg) and
  [`qr/arrival-qr.png`](qr/arrival-qr.png) — generated from the deployed URL.
- **Door sheet**: [`sign/arrival-door-sheet.pdf`](sign/arrival-door-sheet.pdf)
  (letter, vector) and [`sign/arrival-door-sheet.png`](sign/arrival-door-sheet.png)
  (2550×3300, 300 DPI). One printable, posted at the door: the three steps, the
  QR, the URL for a camera that will not focus, and both phone numbers.
- **Room sign-in cards**: [`sign/arrival-room-cards.pdf`](sign/arrival-room-cards.pdf)
  — 32 cut-out cards, four to a letter page, one QR per suite. Each code opens
  `arrival/?room=<suite>`, so a guest scanning from inside the room signs in for
  that suite instead of alerting us to "a guest at the front door". The tap also
  marks that suite signed in on the front desk board, over the same sync channel
  the housekeeping flyers use — so the sign-in is visible even when the WhatsApp
  draft on the guest's phone is never sent.

Tapping **I’m at the door** swaps in a confirmation state in place — no reload
and no URL change, so refreshing the page can never send a second alert.

### The alert itself: one function, zero setup by default

Every bit of delivery lives behind **`sendArrivalAlert()`** in
[`src/arrival/alert.js`](src/arrival/alert.js). Swap that one file to change how
staff are paged; the page never needs to change.

| Configured? | What the tap does |
| --- | --- |
| `ALERT_ENDPOINT` left empty (**default**) | Opens WhatsApp to Tony (713-446-0395) in a new tab, with “Guest at the front door of OYO 90631 (3101 Sage Rd), arrived 1:07 AM.” already written. Nothing to set up. |
| `ALERT_ENDPOINT` set to the Worker URL | The Worker pushes to **both** after-hours numbers (832.834.0203 and 713.446.0395) via WhatsApp Cloud API and/or Telegram. |

If the Worker is unreachable or has no credentials yet (503), the page falls
back to the WhatsApp composer. If the browser refuses to open it (blocked
popup, or an in-app webview with no WhatsApp), the tap lands on the call
buttons for the desk and Tony instead of claiming the team was notified. The
page never navigates away, so the confirmation state keeps both numbers
reachable — the desk line first, Tony for escalation.

The confirmation is worded for the channel `sendArrivalAlert()` reports back,
so the page never claims more than happened. A tab that opens is not proof
WhatsApp handled the message — a phone without WhatsApp lands on a download page
— and nothing readable comes back from that cross-origin tab, so the `whatsapp`
state is worded as “written, not sent, and we can’t see whether it opened”
rather than as a delivery:

| `channel` | What the guest is told |
| --- | --- |
| `server` | “We’ve got it.” — manager on duty and security **notified**. |
| `whatsapp` | “Finish it in WhatsApp.” — the message is **written to Tony, not sent yet**, and the page cannot see whether the app even opened; the rows and “No WhatsApp opened, or nobody after 3 minutes?” sit above the two call buttons. |
| `none` | Nothing opened → the failure panel with the desk and Tony numbers. |

### Optional: turn on the server-side push

The Worker in [`arrival-worker/`](arrival-worker/src/index.js) does the sending.
Everything above works without it; this is only for a real push.

```bash
cd arrival-worker
npm install
npx wrangler deploy          # gives https://oyo-90631-arrival.<account>.workers.dev
```

Then set that URL as `ALERT_ENDPOINT` in `src/arrival/alert.js` and redeploy the
site. Worker secrets (set with `npx wrangler secret put <NAME>`, never committed):

| Secret | Purpose |
| --- | --- |
| `WHATSAPP_ACCESS_TOKEN` | Meta app → WhatsApp → API Setup (use a System User token for production, temporary ones expire in 24h) |
| `WHATSAPP_PHONE_NUMBER_ID` | The **Phone number ID** from that page, not the phone number |
| `TELEGRAM_BOT_TOKEN` | Optional alternative/extra channel |
| `TELEGRAM_CHAT_ID` | One chat id, or several separated by commas |

Check the WhatsApp pair before deploying:

```bash
WHATSAPP_ACCESS_TOKEN=... WHATSAPP_TEST_TO=15551234567 npm run whatsapp:test
```

That sends Meta's `hello_world` template — no variables and no approval needed,
so it tests the token and phone number ID alone — and prints Meta's raw reply,
with a plain-English hint for the usual failures (expired token, number not on a
test number's allowlist, template not found). The token is read from the
environment only and never printed; `--to` overrides `WHATSAPP_TEST_TO`,
`--version` overrides the default `v25.0`, and `WHATSAPP_PHONE_NUMBER_ID`
defaults to the project's test number ID.

Once `arrival_alert` is approved, prove the template itself before deploying:

```bash
WHATSAPP_ACCESS_TOKEN=... WHATSAPP_TEST_TO=15551234567 \
  node scripts/whatsapp-test.mjs --template arrival_alert
```

`--template` sends that template with its single body parameter, defaulting to
the real alert wording in Houston time; `--text "..."` sends your own wording
and `--lang` overrides `en_US`. Templates without variables, like `hello_world`,
are still sent with no parameters. The payload shape the Worker sends is pinned
by `tests/arrival-worker.test.js` (`npm test`).

Optional non-secret settings in `arrival-worker/wrangler.toml`:

- `ALLOWED_ORIGINS` — which sites may POST an alert (defaults to the GitHub
  Pages origin and `oyo.theroyeffect.com`).
- `ALERT_WHATSAPP_NUMBERS` — who gets the WhatsApp alert (defaults to both
  numbers above).
- `WHATSAPP_TEMPLATE_NAME` / `WHATSAPP_TEMPLATE_LANG` — the pre-approved template
  the Worker **always** sends through (default `arrival_alert`, `en_US`). A guest
  at 1am has never messaged the hotel, so no 24-hour customer service window is
  open and WhatsApp refuses free-form text; that is why text is never attempted.
  Create the template in WhatsApp Manager as a **Utility** template, language
  `en_US`, with one body variable —
  `Guest at the front door of OYO 90631 (3101 Sage Rd), arrived {{1}}.` — which the alert
  text fills. If the template is missing or unapproved the send fails and the
  page falls back to the WhatsApp composer; `npx wrangler tail` prints Meta's
  reason.
- `GRAPH_VERSION` — Graph API version for the send (default `v25.0`, served
  until 29 Jul 2028; the previous default `v21.0` is removed on 21 Jan 2027).
- `[[kv_namespaces]] ALERT_KV` — optional. The Worker already limits alerts to
  one per IP per minute from memory inside each isolate, which covers someone
  standing at the door tapping again. Binding KV makes that window hold across
  isolates and colos; it is the only thing KV is used for. Neither is a hard
  global rate limit — a caller spread across Cloudflare's edges can still get
  more than one through.

### Recording room sign-ins durably

A room card's code says SIGN IN, so the tap records the suite. There are two
deliveries, and they fail differently:

- **Live** — the page publishes `ARRIVAL_SIGNIN` on the operations sync channel
  (the same no-backend topic the housekeeping flyers use). Every desk board open
  at that moment marks the suite signed in straight away; a board that was
  closed misses it.
- **Durable** — the Worker stores the last sign-in per suite in KV and the board
  polls `/signins` every 30 seconds, so opening the board in the morning shows
  last night's arrivals.

The durable half is off until the Worker is deployed. To turn it on:

```bash
npx wrangler kv namespace create SIGNIN_KV   # inside arrival-worker/
# paste the id into the [[kv_namespaces]] block in arrival-worker/wrangler.toml
npx wrangler deploy
```

Then set the Worker origin in [`src/constants/arrival.js`](src/constants/arrival.js)
and rebuild:

```js
export const ARRIVAL_WORKER_URL = 'https://oyo-90631-arrival.<account>.workers.dev';
```

That one constant also switches the alert from the WhatsApp draft to the
server-side push (`/alert`); with no Meta or Telegram secrets the Worker answers
503 and the page falls back to the draft, so setting it early is safe.

Both endpoints are public in the same way the sync topic already is — this app
has no login anywhere. `/signin` takes a suite number and a time; `/signins`
lists which suites have signed in since. No guest names, no contact details. A
sign-in is cleared when the board checks the suite out or re-statuses it, and by
KV when the week is up.

### Regenerating the QR and the door sheet

```bash
# after the page is deployed, so the code points at the real URL
node scripts/generate-qr.mjs https://rulloa1.github.io/3101sage/arrival/

# three steps, QR, URL, both numbers (pip install reportlab pymupdf)
python3 scripts/generate-door-sheet.py

# one code per suite into qr/rooms/, then the four-up in-room cards
node scripts/generate-room-qr.mjs
python3 scripts/generate-room-cards.py
```

---

## 🚀 Development & Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Start local development server with instant HMR
npm run dev

# 3. Build optimized production bundle
npm run build

# 4. Preview production build locally
npm run preview
```

🌐 **Production Deployment**: Automatically built and deployed on every push to `main` via GitHub Actions at:  
[https://rulloa1.github.io/3101sage/](https://rulloa1.github.io/3101sage/)
