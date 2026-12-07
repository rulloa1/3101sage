# RoomSync Voice Booking Agent

A phone line that takes a room reservation by voice. Twilio supplies the
phone number and carries the call audio; everything that makes it an
*agent* — transcription, the conversation, deciding when to book, and the
spoken reply — runs on Cloudflare (Workers AI + the Agents SDK's voice
channel), not a third-party AI vendor.

A booked reservation is persisted atomically in the `VoiceBookingsStore` SQLite
Durable Object and relayed privately to the authenticated staff sync hub on
`roomsync-whatsapp` (`WHATSAPP_SYNC_URL`), so it appears in the **Reservations**
tab without exposing guest PII on the public `ntfy.sh` channel — tagged
`channel: "voice"` so staff can tell it apart from a reservation they typed
in themselves, without it being treated as a separate booking source (it's
still `source: "direct"`, same as any phone-in or walk-up).

## What's genuinely unverified here

Cloudflare's own docs don't ship a Twilio-specific example (only Plivo and
Telnyx are, as of this writing) — this Worker follows the `@cloudflare/voice-twilio`
package's README and the pattern used in Cloudflare's published Plivo example
(same shape: an adapter that terminates the provider's Media Stream WebSocket
and transcodes to/from the agent's PCM audio). **Test a real call before
relying on this** — the one place telephony providers tend to differ is in
exactly which fields `TwilioAdapter` exposes about the caller, so this agent
deliberately asks the caller for their name and callback number out loud
rather than assuming caller-ID is available, which sidesteps that gap.

## One-time setup (yours to do — none of it can be done on your behalf)

### 1. A Twilio Voice-capable phone number
The WhatsApp Sandbox number from the Messages setup is a **shared test
number and won't work for this** — Voice needs its own real number.
1. In the same Twilio account, go to **Phone Numbers → Buy a number** and get
   one with **Voice** capability (a few dollars, plus a small per-minute cost
   once it's live).
2. Note the Account SID and Auth Token from the Twilio Console (same ones
   used for WhatsApp, if you still have them).

### 2. Cloudflare Workers AI + Durable Objects
From this `voice-worker/` folder:
```
npm install
npx wrangler login
npx wrangler kv namespace create VOICE_KV
```
Paste the returned id into `wrangler.jsonc`, replacing
`REPLACE_WITH_YOUR_KV_NAMESPACE_ID`.

Set the staff key and Twilio Auth Token. Both are required: without
`STAFF_API_KEY` every dashboard route answers `503`, and without
`TWILIO_AUTH_TOKEN` every call is refused (`503` on `/voice/answer`, `403` on
`/twilio`) rather than answered unverified:
```
npx wrangler secret put STAFF_API_KEY      # the SAME key as the WhatsApp Worker
npx wrangler secret put TWILIO_AUTH_TOKEN  # Twilio Console → Account → Auth Token
```

Deploy:
```
npx wrangler deploy
```
This prints the Worker's URL, e.g. `https://roomsync-voice-agent.<your-subdomain>.workers.dev`.

### 3. Point the Twilio number at the Worker
In the Twilio Console, open your Voice number's configuration and set
**"A call comes in"** to:
```
https://roomsync-voice-agent.<your-subdomain>.workers.dev/voice/answer
```
Method: `HTTP POST`.

### 4. Point the dashboard at the Worker
This reuses the same staff-key pattern as the WhatsApp integration. If you've
already set `WHATSAPP_API_BASE` in `src/constants/integrations.js`, add a
sibling `VOICE_API_BASE` pointing at this Worker's URL (the frontend wiring
for the Reservations tab's voice backfill expects that constant).

### Allowed origins
`ALLOWED_ORIGINS` in `wrangler.jsonc` lists the sites the dashboard is served
from. Add `http://localhost:5173` while developing locally.

### What is protected
| Route | Protection |
|---|---|
| `POST /voice/answer` | `X-Twilio-Signature` checked against `TWILIO_AUTH_TOKEN`; refused without it |
| `/twilio` (Media Stream WebSocket) | Two-minute HMAC-signed `?token=` issued only by a verified `/voice/answer` |
| `GET /voice/reservations` | `Authorization: Bearer <STAFF_API_KEY>` |

Private sync events are relayed via `POST /sync/broadcast` to `roomsync-whatsapp`
using `STAFF_API_KEY`, keeping guest details off the public `ntfy.sh` topic.

## Local development
```
npm run dev
```
Runs the Worker locally with `wrangler dev` — there's no mock telephony
provider, so testing the actual call flow means pointing a real (or Twilio's
own test) call at a `wrangler dev --remote` tunnel, or deploying and testing
against the live number.
