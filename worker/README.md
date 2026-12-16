# RoomSync Worker (live sync + WhatsApp)

A small Cloudflare Worker that does two jobs for the RoomSync Pro dashboard:

1. **Live sync between devices.** Every dashboard opens a WebSocket to the
   Worker with the staff key; room, cash, checkout and guest-request updates
   travel over it. Only devices with the key can read or send them. (Before
   this, sync went over a public ntfy.sh topic anyone could read or write.)
2. **WhatsApp** through Twilio.

For WhatsApp it gives the dashboard a real,
two-way WhatsApp conversation through Twilio. The main app is a static site
(GitHub Pages) with no server, and WhatsApp messaging needs one — to receive
Twilio's webhook when a guest messages in, and to keep the Twilio Auth Token
out of the browser when sending. This Worker is that server; everything else
(the dashboard UI) lives in the main app and talks to this Worker over HTTP.

Every WhatsApp message is also pushed onto the sync socket, so a new message
shows up instantly in every open Front Desk / Housekeeping tab.

**Sync only (no WhatsApp yet)?** Do step 2 below, skipping the three
`TWILIO_*` secrets, then step 4. Sync works without Twilio.

## AI auto-reply booking agent

Incoming messages get answered automatically by a booking agent (Workers AI's
`@cf/meta/llama-3.3-70b-instruct-fp8-fast`, with native tool calling — same
Cloudflare AI platform the phone voice agent uses, no separate vendor). It
holds a short natural conversation, and once the guest confirms the details,
books the reservation the same way a staff phone-in would — it lands in the
**Reservations** tab tagged `channel: "whatsapp"`.

**The bot backs off the moment a staff member sends a message into that
thread** — `POST /send` sets `botActive: false` on that conversation so the
two never talk over each other. Staff can hand it back any time with the
toggle at the top of an open conversation in the **Messages** view (or
directly via `POST /conversations/tag {phone, botActive: true}`). A brand new
conversation starts with the bot active by default.

This needs Workers AI enabled on your Cloudflare account — it's part of the
same account as everything else here, nothing extra to sign up for, though
usage beyond the free tier is billed by Cloudflare.

## One-time setup (do this yourself — none of it can be done on your behalf)

There are two ways to connect WhatsApp. **Meta's WhatsApp Cloud API (option A)
is the default**: it's free to test with Meta's test number, and newer Twilio
trial accounts no longer get a WhatsApp Sandbox. Twilio (option B) still works
if the `META_*` secrets are left unset.

### A. Meta WhatsApp Cloud API
1. In [developers.facebook.com](https://developers.facebook.com/apps), open your app (e.g. **RoomSync Pro**) → **WhatsApp → API Setup**.
2. Under **To**, add and verify each phone that should be able to text in while you're on Meta's test number (up to 5).
3. From that page, set these Worker secrets (each command prompts for the value):
   ```
   npx wrangler secret put META_ACCESS_TOKEN      # "Temporary access token" (expires in 24h; use a System User token for production)
   npx wrangler secret put META_PHONE_NUMBER_ID   # "Phone number ID" (not the phone number)
   npx wrangler secret put META_APP_SECRET        # App settings → Basic → App secret
   npx wrangler secret put META_VERIFY_TOKEN      # any random string, e.g. from: openssl rand -hex 16
   npx wrangler secret put STAFF_API_KEY          # if not set already (see step 2.4 below)
   npx wrangler deploy
   ```
4. In **WhatsApp → Configuration → Webhook**, click **Edit**:
   - Callback URL: `https://roomsync-whatsapp.<your-subdomain>.workers.dev/meta/webhook`
   - Verify token: the same `META_VERIFY_TOKEN` value
   - Click **Verify and save**, then under **Webhook fields** subscribe to **messages**.
5. Text the Meta test number from one of the verified phones. The message shows up in the
   Messages view and the booking bot answers.

Meta only allows free-form replies within 24 hours of the guest's last message; that's
how this bot and staff replies are used, so no message templates are needed.

### B. Twilio (alternative)

#### 1. Twilio WhatsApp Sandbox
1. Create a free account at [twilio.com](https://www.twilio.com/try-twilio) if you don't have one.
2. In the Twilio Console, go to **Messaging → Try it out → Send a WhatsApp message**.
3. Follow the on-screen steps to activate the Sandbox — you'll get a Twilio WhatsApp number and a join code like `join happy-tiger`.
4. From the phone(s) that should be able to text the hotel (front desk, a test guest phone), send that join code as a WhatsApp message to the Sandbox number. **This is a Twilio Sandbox limitation**: every phone that wants to message in has to join once. A paid, approved WhatsApp Sender (later, if you want this in real production) removes that requirement.
5. From the Twilio Console dashboard home, copy your **Account SID** and **Auth Token** — keep these secret, never commit them or paste them into chat.

#### 2. Cloudflare account + Wrangler
1. Create a free account at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up) if you don't have one.
2. From this `worker/` folder:
   ```
   npm install
   npx wrangler login
   npx wrangler kv namespace create WHATSAPP_KV
   ```
3. Copy the `id` that command prints into `wrangler.toml`, replacing `REPLACE_WITH_YOUR_KV_NAMESPACE_ID`.
4. Set the four secrets (each prompts for the value — nothing is typed on the command line or stored in this repo):
   ```
   npx wrangler secret put TWILIO_ACCOUNT_SID
   npx wrangler secret put TWILIO_AUTH_TOKEN
   npx wrangler secret put TWILIO_WHATSAPP_FROM
   ```
   `TWILIO_WHATSAPP_FROM` is the Sandbox number from step 1, in `+1XXXXXXXXXX` format (no `whatsapp:` prefix).

   Then the staff access key — the password the dashboard needs to read or send messages:
   ```
   openssl rand -base64 24          # copy the output
   npx wrangler secret put STAFF_API_KEY
   ```
   Without `STAFF_API_KEY` the Worker answers every dashboard request with 503, so it never runs open.
   Give the key to staff privately (not in WhatsApp groups, not in this repo). Each device enters it
   once in the **Messages** view; it is stored only in that browser. Anyone on a device can tap
   **Lock** to remove it. To revoke access for everyone, run `wrangler secret put STAFF_API_KEY`
   again with a new value — every device will be asked for the new key.
5. Deploy:
   ```
   npx wrangler deploy
   ```
   This prints your Worker's URL, e.g. `https://roomsync-whatsapp.<your-subdomain>.workers.dev`.

#### 3. Point Twilio at the Worker
In the Twilio Console Sandbox settings ("WHEN A MESSAGE COMES IN"), set the webhook URL to:
```
https://roomsync-whatsapp.<your-subdomain>.workers.dev/twilio/webhook
```
Method: `HTTP POST`.

### Point the dashboard at the Worker
In GitHub: **Settings → Secrets and variables → Actions → Variables → New repository variable**,
name `VITE_WORKER_URL`, value the Worker URL from step 2. Then re-run the
**Deploy RoomSync React to GitHub Pages** workflow (Actions tab → Run workflow).
(Alternatively, put the URL in `src/constants/integrations.js`.)

From that deploy on, the app syncs only through the Worker; ntfy.sh is no
longer used. Each device then needs the staff key once: tap the sync
indicator (tower icon, top bar) and enter it. A device without the key keeps
working on its own but doesn't sync. The same key unlocks Messages.

### Allowed origins
`ALLOWED_ORIGINS` in `wrangler.toml` lists the sites the dashboard is served from
(default `https://oyo.theroyeffect.com`). Browsers on other sites get no CORS headers.
Add `http://localhost:5173` while developing locally.

### What is protected
| Route | Protection |
|---|---|
| `GET /meta/webhook` | Meta verify token (`META_VERIFY_TOKEN`) |
| `POST /meta/webhook` | Meta request signature (`META_APP_SECRET`) |
| `POST /twilio/webhook` | Twilio request signature (Auth Token) |
| `GET /conversations`, `GET /messages`, `GET /reservations`, `POST /send`, `POST /conversations/tag`, `GET /sync/check`, `GET/POST /staff/guest-portal/<suite>` | `Authorization: Bearer <STAFF_API_KEY>` |
| `GET /sync/ws` (live sync socket) | Staff key, sent as a WebSocket subprotocol; origin must be in `ALLOWED_ORIGINS` |
| `POST /guest/request` (QR flyers, room-card sign-ins) | Open (guests have no key). Only the six flyer request types or a sign-in, for a room number; the Worker rebuilds the message itself, and allows 8 per address and 120 in total per 10 minutes |

The sync relay (`SyncHub`, a Durable Object) stores nothing: it only passes
messages between connected devices. Each device keeps its own copy and merges
what it receives.

## Local development
```
npm run dev
```
Runs the Worker locally with `wrangler dev`. Put local-only values in `worker/.dev.vars`
(git-ignored), e.g. `STAFF_API_KEY=anything` and
`ALLOWED_ORIGINS=http://localhost:5173`, and build the app with
`VITE_WORKER_URL=http://127.0.0.1:8787` to point it there.

## Guest dashboard

Deploy the Worker with the KV binding and staff key described above, set
`VITE_WORKER_URL` to the deployed Worker URL, and allow the dashboard origin in
`ALLOWED_ORIGINS`.

At the front desk, enter the staff key in Messages, then open the suite's guest
statement. Create and privately share the guest dashboard link after checking
the folio belongs to the current guest. The link expires after seven days.
Creating a new link replaces the suite's current link and starts a new chat.
Use Publish current balance after posting charges or payments. The suite statement
and the Messages view (one thread per suite, with the WhatsApp thread linked to
the same suite shown together) both read and reply to the chat. Open pages poll
for changes. KV is eventually consistent across locations, so updates can take
time to appear.

Moving a guest with Move Guest moves that suite's guest dashboard to the new
suite (`POST /staff/guest-portal/<from>?action=move` with `{ toRoom }`): the same
link, access code, statement and chat keep working. A saved link with the old
suite number still signs the guest in to the suite they are in now. Any previous
guest link on the target suite stops working.
