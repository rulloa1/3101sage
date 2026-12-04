# RoomSync WhatsApp Bridge

A small Cloudflare Worker that gives the RoomSync Pro dashboard a real,
two-way WhatsApp conversation through Twilio. The main app is a static site
(GitHub Pages) with no server, and WhatsApp messaging needs one — to receive
Twilio's webhook when a guest messages in, and to keep the Twilio Auth Token
out of the browser when sending. This Worker is that server; everything else
(the dashboard UI) lives in the main app and talks to this Worker over HTTP.

Every message is also relayed onto the same `ntfy.sh` topic the dashboard
already uses for live sync (`roomsync_3101_sage_operations_v2`), so a new
message shows up instantly in every open Front Desk / Housekeeping tab —
no polling, no separate realtime system.

## One-time setup (do this yourself — none of it can be done on your behalf)

### 1. Twilio WhatsApp Sandbox
1. Create a free account at [twilio.com](https://www.twilio.com/try-twilio) if you don't have one.
2. In the Twilio Console, go to **Messaging → Try it out → Send a WhatsApp message**.
3. Follow the on-screen steps to activate the Sandbox — you'll get a Twilio WhatsApp number and a join code like `join happy-tiger`.
4. From the phone(s) that should be able to text the hotel (front desk, a test guest phone), send that join code as a WhatsApp message to the Sandbox number. **This is a Twilio Sandbox limitation**: every phone that wants to message in has to join once. A paid, approved WhatsApp Sender (later, if you want this in real production) removes that requirement.
5. From the Twilio Console dashboard home, copy your **Account SID** and **Auth Token** — keep these secret, never commit them or paste them into chat.

### 2. Cloudflare account + Wrangler
1. Create a free account at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up) if you don't have one.
2. From this `worker/` folder:
   ```
   npm install
   npx wrangler login
   npx wrangler kv namespace create WHATSAPP_KV
   ```
3. Copy the `id` that command prints into `wrangler.toml`, replacing `REPLACE_WITH_YOUR_KV_NAMESPACE_ID`.
4. Set the three secrets (each prompts for the value — nothing is typed on the command line or stored in this repo):
   ```
   npx wrangler secret put TWILIO_ACCOUNT_SID
   npx wrangler secret put TWILIO_AUTH_TOKEN
   npx wrangler secret put TWILIO_WHATSAPP_FROM
   ```
   `TWILIO_WHATSAPP_FROM` is the Sandbox number from step 1, in `+1XXXXXXXXXX` format (no `whatsapp:` prefix).
5. Deploy:
   ```
   npx wrangler deploy
   ```
   This prints your Worker's URL, e.g. `https://roomsync-whatsapp.<your-subdomain>.workers.dev`.

### 3. Point Twilio at the Worker
In the Twilio Console Sandbox settings ("WHEN A MESSAGE COMES IN"), set the webhook URL to:
```
https://roomsync-whatsapp.<your-subdomain>.workers.dev/twilio/webhook
```
Method: `HTTP POST`.

### 4. Point the dashboard at the Worker
In `src/constants/integrations.js`, set `WHATSAPP_API_BASE` to the same Worker URL from step 2, then rebuild/redeploy the main app.

## Local development
```
npm run dev
```
Runs the Worker locally with `wrangler dev` (uses the real secrets/KV you configured above — there's no mock mode).
