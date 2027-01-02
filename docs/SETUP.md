# ChatFlo platform: setup guide

What was built (all inside this Next.js app, deployed on Vercel):

| Piece | Where |
|---|---|
| Webhook (verify + messages/statuses for **all** clients) | `src/app/api/whatsapp/webhook/route.ts`, `src/lib/server/webhook.ts` |
| Cloud API client (send, templates, onboarding calls) | `src/lib/server/graph.ts` |
| Multi-client DB (clients, numbers, contacts, messages, auto-replies) | `db/schema.sql` |
| Token encryption (AES-256-GCM) | `src/lib/server/crypto.ts` |
| Embedded Signup page "Connect WhatsApp" | `/connect` → `src/app/connect/` + `src/app/api/onboarding/embedded-signup/route.ts` |
| Operator dashboard (clients, send, inbox, templates, auto-replies) | `/admin` |
| Legal pages | `/privacy`, `/terms`, `/data-deletion` |

**Rule for every secret below:** type it only into Vercel's Environment Variables screen (or the
`/admin` form for tokens). Never into chat, email, GitHub or code.

---

## 1. Database (Neon Postgres via Vercel)

1. Vercel dashboard → your **chatflo** project → **Storage** tab → **Create Database** → **Neon** (Serverless Postgres) → **Continue**.
2. Region: the one closest to India (e.g. Singapore, or Mumbai if offered). Plan: Free is enough to start.
3. Connect it to the project for **Production, Preview and Development**. Vercel adds `DATABASE_URL` automatically.
4. Create the tables, from your computer (in the repo folder):
   ```bash
   npm install
   npx vercel link          # once
   npx vercel env pull .env.local
   npm run db:migrate       # prints "Schema applied."
   ```
   Running it again is safe.

## 2. Secrets in Vercel

On your computer run `npm run gen:secrets`. It prints three random values.
Vercel → Project → **Settings → Environment Variables** → add (environment: Production + Preview):

| Name | Value |
|---|---|
| `TOKEN_ENCRYPTION_KEY` | from gen:secrets. **Also save it in your password manager**: if it's lost, every client must reconnect. |
| `SESSION_SECRET` | from gen:secrets |
| `WHATSAPP_VERIFY_TOKEN` | from gen:secrets |
| `ADMIN_PASSWORD` | a long password you choose (12+ characters) |
| `META_APP_ID` and `NEXT_PUBLIC_META_APP_ID` | App Dashboard → **App settings → Basic → App ID** (not secret) |
| `META_APP_SECRET` | App Dashboard → **App settings → Basic → App secret → Show** (secret!) |
| `META_GRAPH_VERSION` | `v26.0` |
| `NEXT_PUBLIC_META_ES_CONFIG_ID` | from step 4 below |

Redeploy after adding variables (Deployments → ⋯ → **Redeploy**).

## 3. Webhook in the Meta App Dashboard

1. developers.facebook.com → **My Apps** → ChatFlo app → left menu **WhatsApp → Configuration** (in the new dashboard: **Use cases → Connect with customers through WhatsApp → Customize → Configuration**).
2. **Callback URL:** `https://chatflo.in/api/whatsapp/webhook`
3. **Verify token:** the same value as `WHATSAPP_VERIFY_TOKEN` → **Verify and save**.
4. **Webhook fields → Manage** → subscribe: `messages`, `message_template_status_update`, `phone_number_quality_update`, `account_update`.

This one app-level webhook receives events for every client WABA that subscribes the app.
The code does that subscription automatically during onboarding.

## 4a. Hosted Embedded Signup (the /connect button)

Meta runs the WhatsApp steps on its own page, and tells ChatFlo by webhook when a business finishes.
1. App Dashboard → **WhatsApp** → **Configuration** → Webhook fields: make sure **account_update** is
   **Subscribed**.
2. Copy the **Hosted Embedded Signup** link for your configuration from the App Dashboard (it is a
   facebook.com link and is not a secret).
3. Vercel → Settings → Environment Variables → add `NEXT_PUBLIC_META_HOSTED_ES_URL` = that link
   (type: plain, not Sensitive), then redeploy.
4. When a business finishes, the `account_update` webhook (`PARTNER_ADDED`) connects its account with
   ChatFlo's System User token. If a webhook is missed, `/admin` lists the account under "Shared with
   ChatFlo, not connected yet" with a **Connect** button.

The older flows stay available: `/connect?mode=redirect` and `/connect?mode=popup`.

## 4. Embedded Signup configuration (Facebook Login for Business)

1. App Dashboard → **Facebook Login for Business** (add the product if missing) → **Settings**:
   - **Login with the JavaScript SDK:** Yes
   - **Allowed domains for the JavaScript SDK:** `https://chatflo.in`
   - **Valid OAuth redirect URIs:** `https://chatflo.in/api/onboarding/callback` and
     `https://www.chatflo.in/api/onboarding/callback` (the signup sends people back here; the
     address must match exactly). Keep `https://chatflo.in/` too.
2. **Facebook Login for Business → Configurations → Create configuration**:
   - Name: `ChatFlo WhatsApp signup`
   - Login variation: **WhatsApp Embedded Signup**
   - Access token: **System-user access token**, expiry **Never**
   - Assets: **WhatsApp accounts**
   - Permissions: `whatsapp_business_management`, `whatsapp_business_messaging` (and `business_management` if offered)
3. Copy the **Configuration ID** into `NEXT_PUBLIC_META_ES_CONFIG_ID` in Vercel, then redeploy.
4. Test on `https://chatflo.in/connect`. The button sends you to Meta and back to
   `/api/onboarding/callback`; the old JavaScript SDK popup is still at `/connect?mode=popup`. Until App Review is approved, only people with a role on the app
   (Admin, Developer, Tester) can complete it.

Meta names and menus move often. If a label differs, look for the same idea nearby.

## 5. Add ChatFlo's own number to the dashboard

1. business.facebook.com → **Settings → Users → System users → Add**: name `chatflo-server`, role **Admin**.
2. Select it → **Assign assets**: your **app** (Full control) and the **ChatFlo WABA** (Full control).
3. **Generate new token**: choose the app, expiry **Never**, permissions `whatsapp_business_messaging`,
   `whatsapp_business_management`, `business_management`. Copy it.
4. Go to `https://chatflo.in/admin`, sign in, and in **Add an existing WhatsApp Business Account** enter
   name `ChatFlo`, WABA ID `1359054982878499` and paste the token. It's stored encrypted and never shown again.
   Leave "Register" unticked: your number is already connected.
5. Send yourself a test message from the client page. Reply from your phone: the reply appears under **Conversations**.

## 5b. Never-expiring client access (partner token)

Embedded Signup tokens expire after 60 days. ChatFlo avoids this by giving its own
System User (never-expiring token) access to each client's WhatsApp account right after
signup, and using that token from then on.

1. Database update (once): Neon → SQL Editor → run
   ```sql
   ALTER TABLE clients ADD COLUMN IF NOT EXISTS is_partner         BOOLEAN NOT NULL DEFAULT false;
   ALTER TABLE clients ADD COLUMN IF NOT EXISTS uses_partner_token BOOLEAN NOT NULL DEFAULT false;
   ALTER TABLE clients ADD COLUMN IF NOT EXISTS token_expires_at   TIMESTAMPTZ;
   ```
   (Already included in `db/schema.sql` for new databases.)
2. `/admin` → **ChatFlo** client → **Access token** → **Use as ChatFlo partner account**.
   Only an account added with a never-expiring System User token is accepted.
3. Every new signup is switched automatically. For a client that still shows
   "Own token, expires …" (in red), click **Switch to ChatFlo System User**.

## 6. Housekeeping

- `webhook_events` keeps raw payloads for debugging. Prune monthly:
  `DELETE FROM webhook_events WHERE received_at < now() - interval '30 days';`
- Message retention promised in the privacy policy is 12 months:
  `DELETE FROM messages WHERE created_at < now() - interval '12 months';`
- To serve functions from Mumbai, set Vercel → Settings → Functions → Region to `bom1` (optional).

## Local development

`cp .env.example .env.local`, fill it in, `npm run dev`. Signature checks are skipped only when
`META_APP_SECRET` is unset **and** not in production. To receive real webhooks locally use a tunnel
(e.g. `npx cloudflared tunnel --url http://localhost:3000`), or just test on a Vercel preview.

## Machine owner form (Yanthram)

- Public form: `/forms/yanthram/owner` (`?lang=ml|en|hi|ta|kn` picks the language). It saves to `rental.machine_owners` and `rental.owner_machines`. The `rental` schema holds what only rental businesses need; tables every client uses are in `public`.
- Run `db/schema.sql` once before using it (Neon → SQL Editor, or `npm run db:migrate`). Until then the form shows "Could not send".
- Check owners at `/admin/clients/<id>/owners`. The WhatsApp number is typed by the owner, not proven, so contact them before approving. A repeat registration for a number only adds machines.
- The machine list is `src/content/yanthram/machines.json`; wording, districts and settings are in `owner-form.ts` beside it. Never change a machine's `code`: saved machines refer to it.

## Yanthram's opening menu on WhatsApp

A new contact gets the language menu, then "I need a machine / I own a machine", then either the list
of details to send (customer) or a button to the registration form (owner). After that a person replies
in `/admin`. Typing `language` opens the language menu again; `machine` and `register` switch roles.
Any other message shows the two buttons again, except while the customer is sending details
(they get one "we got your message", then 5 quiet minutes) and for 30 minutes after you reply from `/admin`. A greeting ("hi") always gets the menu.
Approving an owner sends them a WhatsApp message; see "Approval message" on the Machine owners page.
Wording is in `src/content/yanthram/chat.ts`. Needs the `rental` tables from `db/schema.sql`; until they
exist, the client's ordinary auto-replies run instead. Other clients are not affected.

After the form, the owner is asked on WhatsApp where each machine is kept (wording: `src/content/yanthram/owner-setup.ts`).
The pin shows on the Machine owners page. An owner who stops halfway gets the same question with their next message.

The form button in the chat carries the owner's number, sealed (`src/lib/server/form-link.ts`), for 24 hours, so it is not typed.
The plain link `/forms/yanthram/owner` still asks for the number.

A customer is asked for the machine, the date and the site (`src/lib/server/booking.ts`, wording and `RADIUS_KM`: `src/content/yanthram/booking.ts`). Then
(`src/lib/server/jobs.ts`, wording and the two times: `src/content/yanthram/jobs.ts`):
1. All approved owners of a free machine within 20 km (the 10 nearest machines) are asked at once: available or not.
2. After 5 minutes the owners who have not answered are sent to the number set on the Customer requests page, to be called. Their answer can be entered there.
3. When everyone has answered, or after 20 minutes, the customer gets the available machines. A later "available" sends a new list.
4. The machine they choose is kept for that day. Its owner is told, and so are the others who were available.
Owner names and numbers are never shown to customers. Owners mark busy days on the calendar page; busy machines are not asked.

The two timers run on Vercel Workflows (`src/workflows/wait-for-owners.ts`), which needs no setup. If a timer fails, the next message or visit to Customer requests catches up.
People who last wrote more than 24 hours ago get a template instead, which Meta must approve first.

All templates a rental client needs are on the "Messages for approval" page (`src/lib/server/rental-templates.ts`), with one button that sends the missing ones to Meta.

A registered owner gets their own menu (`src/lib/server/owner-menu.ts`, wording `src/content/yanthram/owner-menu.ts`): calendar, machines (edit, move, delete, add)
and dashboard, which is a short text until its page exists. The calendar and edit pages open with a sealed link that works for 24 hours.

## Map in the owner forms

With `GOOGLE_MAPS_KEY` in Vercel (then redeploy) the registration and edit forms show a Google map for the place of each machine. Without it the chat asks.
In Google Cloud enable **Maps JavaScript API** and **Places API (New)**, and restrict the key to those two and to the website `https://chatflo.in/*`.
The key is visible in the page, which is normal for a browser key; the restriction protects it. A place chosen on the map is used only when the
number came from the chat or the owner is new; otherwise the owner is asked in the chat.
