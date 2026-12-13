# ChatFlo: Meta App Review package

Submit only after `docs/SETUP.md` steps 1–5 are done and the site is live. Reviewers open your
links and watch your recordings. Everything they see must work.

## 0. Before you submit: checklist

- [ ] Test API calls counted for every permission (App Review → **Requests** / **Testing** counters green; can take up to 24h)
- [ ] App Dashboard → **App settings → Basic**:
  - [ ] **App icon** 1024×1024 PNG (ChatFlo logo, no Meta/WhatsApp logos)
  - [ ] **Privacy Policy URL:** `https://chatflo.in/privacy`
  - [ ] **Terms of Service URL:** `https://chatflo.in/terms`
  - [ ] **User data deletion:** choose "Data deletion instructions URL" → `https://chatflo.in/data-deletion`
  - [ ] **Category:** Business and pages (or "Messaging" if offered)
  - [ ] **Contact email:** an address you read daily (e.g. support@chatflo.in)
  - [ ] **App domains:** `chatflo.in`
  - [ ] **Business** linked: ChatFlo portfolio (2132020731083463), verified
- [ ] App Dashboard → **App settings → Advanced** (or the Tech Provider onboarding checklist): complete **Access verification** if shown
- [ ] `/connect` works for a test user with a role on the app
- [ ] At least one APPROVED template on ChatFlo's WABA (create via `/admin`, approval is usually minutes)

## 1. Permissions to request (Advanced Access)

| Permission | Why ChatFlo needs it |
|---|---|
| `whatsapp_business_messaging` | Send and receive WhatsApp messages for client businesses through the Cloud API. |
| `whatsapp_business_management` | Read client WABAs and phone numbers, subscribe to their webhooks, create and list message templates. |
| `business_management` | Read the business portfolio a client shares during Embedded Signup, to link the WABA to the right business. |
| `public_profile` | Default. Identifies the person who completed signup. Usually granted automatically. |

## 2. Screen-recording scripts

General rules: record at 1080p, English UI (Facebook + browser), no music. Show the full browser
window **including the address bar**, so the reviewer sees chatflo.in. Add short captions or narration
for each step. 1–3 minutes each. Don't show tokens or secrets on screen (the token field is a password field).
Use your phone's screen mirroring, or film the phone next to the screen, to show WhatsApp.

### Video A: `whatsapp_business_messaging` (send + receive)

1. Caption: "ChatFlo lets businesses message their customers on WhatsApp."
2. Open `https://chatflo.in/admin/login`, sign in.
3. Click client **ChatFlo**. Point at the phone number row (number, display name, "Registered").
4. **Send a message**: From = ChatFlo number. To = your personal WhatsApp number. Choose
   **Approved template** → e.g. `order_update`, fill in the values → **Send**. "Sent." appears.
5. Show your phone: the template message arrives from ChatFlo.
6. On the phone, reply "Hello, what is the price?".
7. Back in the dashboard, refresh, open **Conversations** → your contact. Show the incoming message
   and the automatic reply (if a "price" auto-reply is set). Show statuses delivered/read.
8. Type a free-form reply in the conversation → **Send** → show it arriving on the phone.
9. Caption: "Messages are sent with the Cloud API using whatsapp_business_messaging."

### Video B: `whatsapp_business_management` (templates + account data)

1. Caption: "ChatFlo manages a business's WhatsApp account: numbers and message templates."
2. In `/admin`, open client **ChatFlo**. Click **Refresh from Meta**: numbers, quality rating and limit load from the API.
3. Scroll to **Message templates** → existing templates with status are listed from the API.
4. **Create a template**: name `appointment_reminder`, category Utility, language English, body
   `Hi {{1}}, this is a reminder of your appointment on {{2}}.`, examples "Anita", "20 Dec 10:30 AM" → **Submit for approval**.
5. The success message shows status PENDING. Click **Refresh** → the new template appears in the list.
6. Open **WhatsApp Manager** (business.facebook.com → WhatsApp accounts → Message templates) in another tab:
   the same template is there. This proves the API created it.
7. (Optional) After approval, send it as in Video A.

### Video C: `business_management` + Embedded Signup (client onboarding)

Use a test Facebook account that has a role on the app (e.g. your own) and a spare phone number
(your new company's SIM works, **but only if you're ready to onboard it**. Otherwise use another spare number).

1. Caption: "A business connects its own WhatsApp number to ChatFlo with Meta's Embedded Signup."
2. Open `https://chatflo.in/connect`. Enter a business name → **Connect WhatsApp**.
3. In the Meta popup: log in → **Continue** → select/create the business portfolio → create a WhatsApp
   Business Account → set display name → add the phone number → verify with the code → confirm permissions → **Finish**.
4. Back on the page: "Your WhatsApp number is connected to ChatFlo."
5. Open `/admin`: the new client appears (source "Embedded Signup"), with its business ID, WABA ID and number.
6. Caption: "ChatFlo uses business_management to read the shared business portfolio and link it to the client account."

## 3. Answers to the review questions (edit to match reality)

**Describe how your app uses this permission. (`whatsapp_business_messaging`)**
> ChatFlo is a WhatsApp Business messaging platform for small businesses in India (clinics, salons,
> shops, coaching centres). Businesses connect their own WhatsApp Business Account through Embedded
> Signup on chatflo.in. ChatFlo then uses whatsapp_business_messaging to send messages on the
> business's behalf (approved template messages such as order updates and payment reminders, and
> replies inside the 24-hour customer service window) and to receive their customers' messages via
> webhooks, which are shown in the ChatFlo dashboard inbox and can trigger auto-replies configured by
> the business. Opt-outs (STOP) are handled automatically.

**`whatsapp_business_management`**
> ChatFlo uses whatsapp_business_management to (1) read the WhatsApp Business Account and phone
> numbers a business shared through Embedded Signup, including quality rating and messaging limits,
> (2) subscribe our app to the business's WABA webhooks so we receive its messages and status
> updates, (3) register the business's phone number for Cloud API use, and (4) create, list and delete
> message templates from the ChatFlo dashboard, so businesses can submit templates for approval without
> leaving ChatFlo.

**`business_management`**
> During Embedded Signup, a business shares its Meta business portfolio with ChatFlo. We use
> business_management to read which business portfolio owns the shared WhatsApp Business Account so
> we can link it to the correct ChatFlo customer account, and to support Tech Provider onboarding.
> We do not manage ads, pages or other assets.

**Data handling questions** (App Dashboard → **App Review → Data handling** / Data Use Checkup)

| Question | Suggested answer |
|---|---|
| Do you have data processors or service providers with access to Platform Data? | **Yes**: Vercel (hosting), Neon (database), Google Workspace/SMTP provider (email). They process data only to provide their service to ChatFlo. |
| Who is the responsible entity? | ChatFlo (the business portfolio owner), India. |
| Have you shared Platform Data with public authorities in the last 12 months? | **No** (answer truthfully). |
| Policies for requests from public authorities | "We require a valid legal process, challenge overbroad requests, disclose only the minimum data required, and keep a record of requests." Tick the options that are true. |
| Do you transfer Platform Data across countries? | Yes if your DB region is outside India (e.g. Singapore). Say so. |

**Allowed usage / platform terms**: confirm that you:
- Use data only to provide the service to the business that connected its account.
- Don't sell data, use it for ads, or share it with data brokers.
- Delete data on request (link `https://chatflo.in/data-deletion`) and when a client disconnects.
- Store tokens encrypted (AES-256-GCM) and restrict dashboard access with a password.

**Test credentials for reviewers** (App Review → "Notes for reviewer"):
> Admin dashboard: https://chatflo.in/admin/login, password: provided here (create a separate
> temporary password, set it as ADMIN_PASSWORD, and change it after review). The screencasts show the
> full flow. Embedded Signup at https://chatflo.in/connect requires a Facebook account; reviewers can
> use their own test account.

Writing a password in the reviewer notes is normal (Meta needs to log in). Use a **temporary** one and rotate it afterwards.

## 4. Common rejection reasons to avoid

- Screencast doesn't show the permission being used **in your app's UI** (not Graph API Explorer).
- Privacy policy URL broken or doesn't mention the data you get from Meta (ours covers it).
- No visible end-to-end result (always show the message arriving on the phone / the template in WhatsApp Manager).
- Using a test number that isn't the business's own, or showing other people's data.
