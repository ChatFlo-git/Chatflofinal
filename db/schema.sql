-- ChatFlo multi-client schema (PostgreSQL). Safe to run repeatedly.

CREATE TABLE IF NOT EXISTS clients (
  id               BIGSERIAL PRIMARY KEY,
  name             TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'active',          -- active | disabled
  meta_business_id TEXT,
  waba_id          TEXT NOT NULL UNIQUE,
  waba_name        TEXT,
  access_token_enc TEXT NOT NULL,                           -- AES-256-GCM, see src/lib/server/crypto.ts
  token_source     TEXT NOT NULL DEFAULT 'embedded_signup', -- embedded_signup | manual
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
