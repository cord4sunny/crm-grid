# Twilio Click-to-Call Setup

This feature adds a **Call** button on every lead with two modes:

1. **Call via Browser** — agent speaks through their computer (WebRTC)
2. **Call via My Phone** — Twilio rings the agent's phone, then connects the lead

Every call is logged, and recordings show up in a new **Calls** tab inside the lead drawer.

---

## 1. One-time Twilio Console setup

### a) Base credentials (required for both modes)

1. Go to https://console.twilio.com
2. Copy **Account SID** and **Auth Token** from the dashboard
3. Buy a voice-capable phone number (Phone Numbers → Buy a number) — ~$1/month

### b) Extra items (required for Option A — browser calling)

4. **API Key + Secret**
   Console → Account → API keys & tokens → Create API key (type: **Standard**)
   Copy the SID and the Secret (the Secret is shown only once).
5. **TwiML App**
   Console → Voice → Manage → TwiML apps → Create new
   - Friendly name: `CRM Grid Voice`
   - Voice Request URL: `${TWILIO_WEBHOOK_BASE_URL}/api/twilio/voice` (method POST)
   - Leave status callback empty
   Copy the SID.

### c) Free trial notes

- Trial calls play a "You have a trial account" intro message.
- You can only call numbers that are **verified caller IDs**.
  Add your own + any teammate's number: Console → Phone Numbers → Verified Caller IDs.
- $15 trial credit covers ~1000 minutes of US calls. Upgrade when you go live.

---

## 2. Local development (with ngrok)

Twilio webhooks must reach your machine from the internet.

```bash
# install ngrok once
brew install ngrok   # or download from https://ngrok.com/download

# start your app
npm run dev

# in another terminal, expose it
ngrok http 3000
```

ngrok prints a public URL, e.g. `https://abcd-1234.ngrok-free.app`. Copy it.

---

## 3. Environment variables

Add to `.env.local`:

```bash
# Base
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your-auth-token
TWILIO_PHONE_NUMBER=+1XXXXXXXXXX
TWILIO_WEBHOOK_BASE_URL=https://abcd-1234.ngrok-free.app

# Browser calling (Option A)
TWILIO_API_KEY_SID=SKxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_API_KEY_SECRET=your-api-key-secret
TWILIO_TWIML_APP_SID=APxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Dev only (skip signature validation on local webhooks)
TWILIO_SKIP_SIGNATURE_CHECK=true
```

Restart `npm run dev` after adding.

**Important**: In the TwiML App in the Twilio console, set the Voice Request URL to
`${TWILIO_WEBHOOK_BASE_URL}/api/twilio/voice`. Update it whenever ngrok gives you a new URL.

---

## 4. Using the feature

1. Each agent should open **Settings → Profile** and fill in their **Phone Number** in E.164 format (e.g. `+919876543210`). Only needed for "Call via My Phone".
2. Open any lead → drawer → click **Call** on the sidebar, or switch to the **Calls** tab.
3. Choose "Call via Browser" (grants mic permission on first use) or "Call via My Phone".
4. Edit the phone number in the modal if you need to call a different number — the saved lead phone is not modified.
5. After a call completes, the recording appears in the Calls tab within ~30 seconds.

---

## 5. What's stored

- `CallLog` collection: leadId, agentId, to/from, status, duration, recordingSid, etc.
- `LeadTimeline` entry with `type: 'Call'` so it shows up in the Updates tab.
- Recordings stay in Twilio; our API proxies them with Twilio Basic Auth when you play them.

## 6. Production checklist

- Unset `TWILIO_SKIP_SIGNATURE_CHECK` so webhook signatures are validated.
- Replace `TWILIO_WEBHOOK_BASE_URL` with the deployed app URL.
- Upgrade the Twilio account (add payment method) so verified-caller-ID restriction is removed.
- Review call recording consent per region — you chose to NOT play a recording announcement; consider adding one for India/US compliance.
