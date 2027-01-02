-- ChatFlo multi-client schema (PostgreSQL). Safe to run repeatedly.

CREATE TABLE IF NOT EXISTS clients (
  id               BIGSERIAL PRIMARY KEY,
  name             TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'active',          -- active | disabled
  meta_business_id TEXT,
  waba_id          TEXT NOT NULL UNIQUE,
  waba_name        TEXT,
  access_token_enc TEXT NOT NULL,                           -- AES-256-GCM, see src/lib/server/crypto.ts
  token_source     TEXT NOT NULL DEFAULT 'embedded_signup', -- embedded_signup | hosted_signup | manual
  onboarded_by     TEXT,                                    -- Facebook user name/ID who completed signup
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS phone_numbers (
  id                   BIGSERIAL PRIMARY KEY,
  client_id            BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  phone_number_id      TEXT NOT NULL UNIQUE,
  display_phone_number TEXT,
  verified_name        TEXT,
  quality_rating       TEXT,
  messaging_limit      TEXT,
  platform_type        TEXT,
  registration_pin_enc TEXT,                                -- two-step verification PIN we set (encrypted)
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS phone_numbers_client_idx ON phone_numbers(client_id);

CREATE TABLE IF NOT EXISTS contacts (
  id              BIGSERIAL PRIMARY KEY,
  client_id       BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  wa_id           TEXT NOT NULL,                            -- customer's WhatsApp number, digits only
  name            TEXT,
  opted_out       BOOLEAN NOT NULL DEFAULT false,
  last_inbound_at TIMESTAMPTZ,                              -- opens the 24h customer service window
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (client_id, wa_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id                BIGSERIAL PRIMARY KEY,
  client_id         BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  contact_id        BIGINT REFERENCES contacts(id) ON DELETE CASCADE,
  phone_number_id   TEXT NOT NULL,
  direction         TEXT NOT NULL,                          -- in | out
  wa_message_id     TEXT UNIQUE,
  type              TEXT NOT NULL,                          -- text | template | image | button | ...
  body              TEXT,
  template_name     TEXT,
  status            TEXT NOT NULL,                          -- received | sent | delivered | read | failed
  pricing_category  TEXT,                                   -- marketing | utility | authentication | service (from status webhooks)
  billable          BOOLEAN,
  error             JSONB,
  payload           JSONB,
  sent_by           TEXT,                                   -- dashboard | auto_reply | api
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  status_updated_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS messages_client_created_idx ON messages(client_id, created_at DESC);
CREATE INDEX IF NOT EXISTS messages_contact_created_idx ON messages(contact_id, created_at DESC);

CREATE TABLE IF NOT EXISTS auto_replies (
  id         BIGSERIAL PRIMARY KEY,
  client_id  BIGINT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  match_type TEXT NOT NULL,                                 -- exact | contains | default
  keyword    TEXT,                                          -- lower-case; NULL for default
  reply      TEXT NOT NULL,
  active     BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auto_replies_client_idx ON auto_replies(client_id);

-- Raw webhook log for debugging and replay. Prune regularly (see docs/SETUP.md).
CREATE TABLE IF NOT EXISTS webhook_events (
  id          BIGSERIAL PRIMARY KEY,
  field       TEXT,
  waba_id     TEXT,
  payload     JSONB NOT NULL,
  processed   BOOLEAN NOT NULL DEFAULT false,
  error       TEXT,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- v2 (partner token): ChatFlo's own never-expiring system user token is used for
-- clients once that system user has been assigned to their WABA.
ALTER TABLE clients ADD COLUMN IF NOT EXISTS is_partner          BOOLEAN NOT NULL DEFAULT false; -- ChatFlo's own account: its token is the partner token
ALTER TABLE clients ADD COLUMN IF NOT EXISTS uses_partner_token  BOOLEAN NOT NULL DEFAULT false; -- send for this client with the partner token
ALTER TABLE clients ADD COLUMN IF NOT EXISTS token_expires_at    TIMESTAMPTZ;                    -- expiry of this client's own token (NULL = never/unknown)

-- v3 (machine owners): owners who register through a client's web form
-- (/forms/<client>/owner). Everything stays 'pending' until checked in /admin.
-- Tables that only one kind of business needs live in a schema of their own
-- ("rental" here); what every client uses stays in public. Rows still carry client_id.
CREATE SCHEMA IF NOT EXISTS rental;
-- Earlier drafts put these two in public: move them.
ALTER TABLE IF EXISTS public.machine_owners SET SCHEMA rental;
ALTER TABLE IF EXISTS public.owner_machines SET SCHEMA rental;

CREATE TABLE IF NOT EXISTS rental.machine_owners (
  id         BIGSERIAL PRIMARY KEY,
  client_id  BIGINT NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  wa_id      TEXT NOT NULL,                                 -- WhatsApp number as typed in the form, digits only (not proven)
  name       TEXT NOT NULL,
  alt_phone  TEXT,
  district   TEXT NOT NULL,                                 -- district id, see src/content/yanthram/owner-form.ts
  place      TEXT NOT NULL,
  language   TEXT NOT NULL,                                 -- en | ml | hi | ta | kn
  status     TEXT NOT NULL DEFAULT 'pending',               -- pending | approved | rejected
  consent_at TIMESTAMPTZ NOT NULL,                          -- when they ticked the permission box
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (client_id, wa_id)
);

CREATE TABLE IF NOT EXISTS rental.owner_machines (
  id               BIGSERIAL PRIMARY KEY,
  owner_id         BIGINT NOT NULL REFERENCES rental.machine_owners(id) ON DELETE CASCADE,
  submission_id    UUID NOT NULL,                           -- one per form sent, so a double tap is saved once
  position         INT NOT NULL,
  submitted_name   TEXT NOT NULL,                           -- name typed with this submission
  type_code        TEXT NOT NULL,                           -- code from src/content/yanthram/machines.json, or 'other'
  type_other       TEXT,
  company          TEXT,
  model            TEXT,
  year             INT,
  rate_hour        NUMERIC(10,2),                           -- INR; an owner gives at least one of the three rates
  rate_day         NUMERIC(10,2),
  rate_trip        NUMERIC(10,2),
  operator         BOOLEAN NOT NULL,
  travel           TEXT NOT NULL,                           -- district | nearby | kerala
  transport_charge TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (submission_id, position)
);
CREATE INDEX IF NOT EXISTS owner_machines_owner_idx ON rental.owner_machines(owner_id);
-- For a database where the first draft of this table was already created.
ALTER TABLE rental.owner_machines ADD COLUMN IF NOT EXISTS rate_hour NUMERIC(10,2);
ALTER TABLE rental.owner_machines ADD COLUMN IF NOT EXISTS rate_day  NUMERIC(10,2);
ALTER TABLE rental.owner_machines ADD COLUMN IF NOT EXISTS rate_trip NUMERIC(10,2);
ALTER TABLE rental.owner_machines DROP COLUMN IF EXISTS rate;
ALTER TABLE rental.owner_machines DROP COLUMN IF EXISTS rate_unit;
ALTER TABLE rental.owner_machines DROP COLUMN IF EXISTS min_hire;
ALTER TABLE rental.owner_machines DROP COLUMN IF EXISTS diesel;

-- Where each WhatsApp contact is in the opening menu (language, then customer or owner).
CREATE TABLE IF NOT EXISTS rental.chat_state (
  contact_id BIGINT PRIMARY KEY REFERENCES public.contacts(id) ON DELETE CASCADE,
  client_id  BIGINT NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  language   TEXT,                                          -- ml | en | ta | hi | kn
  role       TEXT,                                          -- customer | owner
  asks       INT NOT NULL DEFAULT 0,                        -- times the open question was sent without an answer
  asked_at   TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Where each machine is kept: the pin the owner sent on WhatsApp after the form.
ALTER TABLE rental.owner_machines ADD COLUMN IF NOT EXISTS lat        DOUBLE PRECISION;
ALTER TABLE rental.owner_machines ADD COLUMN IF NOT EXISTS lng        DOUBLE PRECISION;
ALTER TABLE rental.owner_machines ADD COLUMN IF NOT EXISTS located_at TIMESTAMPTZ;

-- Owners switch each machine between free and busy on WhatsApp; customers only see free ones.
ALTER TABLE rental.owner_machines ADD COLUMN IF NOT EXISTS available BOOLEAN NOT NULL DEFAULT true;

-- What a customer wants to book. 'draft' while the chat is still asking; the next question is whatever is still empty.
CREATE TABLE IF NOT EXISTS rental.requests (
  id           BIGSERIAL PRIMARY KEY,
  client_id    BIGINT NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  contact_id   BIGINT NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  status       TEXT NOT NULL DEFAULT 'draft',               -- draft | new
  type_code    TEXT,                                        -- code from machines.json, or 'other'
  machine_text TEXT,                                        -- what they typed, when it is not one clear machine
  needed_on    DATE,
  lat          DOUBLE PRECISION,
  lng          DOUBLE PRECISION,
  followed_up  BOOLEAN NOT NULL DEFAULT false,              -- their first message after the result was answered
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS requests_one_draft_idx ON rental.requests(contact_id) WHERE status = 'draft';
CREATE INDEX IF NOT EXISTS requests_client_idx ON rental.requests(client_id, completed_at DESC);

-- Busy until the end of this day, then free again by itself. available = false means busy with no end date.
ALTER TABLE rental.owner_machines ADD COLUMN IF NOT EXISTS busy_until DATE;

-- Request status is also 'confirmed' (the customer chose machine_id: it is busy on that day) or 'cancelled'.
ALTER TABLE rental.requests ADD COLUMN IF NOT EXISTS machine_id BIGINT REFERENCES rental.owner_machines(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS requests_one_job_a_day_idx ON rental.requests(machine_id, needed_on) WHERE status = 'confirmed';

-- One row per owner asked "is your machine free on that day?".
CREATE TABLE IF NOT EXISTS rental.offers (
  id          BIGSERIAL PRIMARY KEY,
  request_id  BIGINT NOT NULL REFERENCES rental.requests(id) ON DELETE CASCADE,
  machine_id  BIGINT NOT NULL REFERENCES rental.owner_machines(id) ON DELETE CASCADE,
  status      TEXT NOT NULL DEFAULT 'asked',                -- asked | yes | no | replaced (the customer chose another)
  problem     TEXT,                                         -- why a WhatsApp message could not be sent, for /admin
  asked_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  answered_at TIMESTAMPTZ,
  UNIQUE (request_id, machine_id)
);
CREATE INDEX IF NOT EXISTS offers_machine_idx ON rental.offers(machine_id, status);

-- Single days an owner marked busy in the calendar. available = false still means busy until they change it.
CREATE TABLE IF NOT EXISTS rental.busy_days (
  machine_id BIGINT NOT NULL REFERENCES rental.owner_machines(id) ON DELETE CASCADE,
  day        DATE NOT NULL,
  PRIMARY KEY (machine_id, day)
);
-- "Busy until" from the earlier chat menu becomes single days; the column is not used any more.
INSERT INTO rental.busy_days (machine_id, day)
  SELECT id, generate_series(current_date, busy_until, interval '1 day')::date FROM rental.owner_machines WHERE busy_until >= current_date
  ON CONFLICT DO NOTHING;
UPDATE rental.owner_machines SET busy_until = NULL WHERE busy_until IS NOT NULL;

-- A machine its owner deleted: kept for past bookings, shown nowhere.
ALTER TABLE rental.owner_machines ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
-- The machine whose new place the owner is about to send.
ALTER TABLE rental.chat_state ADD COLUMN IF NOT EXISTS moving_machine_id BIGINT REFERENCES rental.owner_machines(id) ON DELETE SET NULL;

-- All owners nearby are asked at once: when that was, when the founder got the list of owners to call, and when the customer got the list of machines.
ALTER TABLE rental.requests ADD COLUMN IF NOT EXISTS asked_at   TIMESTAMPTZ;
ALTER TABLE rental.requests ADD COLUMN IF NOT EXISTS alerted_at TIMESTAMPTZ;
ALTER TABLE rental.requests ADD COLUMN IF NOT EXISTS shown_at   TIMESTAMPTZ;

-- Settings of a rental client. alert_wa: the founder's WhatsApp number, digits only.
CREATE TABLE IF NOT EXISTS rental.settings (
  client_id BIGINT PRIMARY KEY REFERENCES public.clients(id) ON DELETE CASCADE,
  alert_wa  TEXT
);
