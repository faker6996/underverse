CREATE TABLE IF NOT EXISTS pro_customers (
  stripe_customer_id text PRIMARY KEY,
  email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pro_subscriptions (
  stripe_subscription_id text PRIMARY KEY,
  stripe_customer_id text NOT NULL REFERENCES pro_customers(stripe_customer_id),
  checkout_session_id text UNIQUE,
  npm_username text,
  status text NOT NULL,
  features text[] NOT NULL,
  current_period_end timestamptz NOT NULL,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  latest_stripe_event_id text,
  stripe_event_created bigint NOT NULL DEFAULT 0,
  last_synced_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pro_subscriptions_npm_username_check CHECK (
    npm_username IS NULL OR npm_username ~ '^[a-z0-9][a-z0-9._-]{0,213}$'
  )
);

CREATE INDEX IF NOT EXISTS pro_subscriptions_customer_idx
  ON pro_subscriptions (stripe_customer_id);
CREATE INDEX IF NOT EXISTS pro_subscriptions_status_idx
  ON pro_subscriptions (status, current_period_end);

CREATE TABLE IF NOT EXISTS pro_license_issuances (
  license_id text PRIMARY KEY,
  license_fingerprint char(64) NOT NULL UNIQUE,
  stripe_subscription_id text NOT NULL
    REFERENCES pro_subscriptions(stripe_subscription_id) ON DELETE CASCADE,
  issued_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  revoke_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pro_license_issuances_expiry_check CHECK (expires_at > issued_at)
);

CREATE INDEX IF NOT EXISTS pro_license_issuances_subscription_idx
  ON pro_license_issuances (stripe_subscription_id, expires_at DESC);

CREATE TABLE IF NOT EXISTS pro_stripe_webhook_events (
  stripe_event_id text PRIMARY KEY,
  event_type text NOT NULL,
  event_created bigint NOT NULL,
  payload_sha256 char(64) NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pro_audit_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  action text NOT NULL,
  subject_type text NOT NULL,
  subject_id text NOT NULL,
  stripe_event_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pro_audit_logs_subject_idx
  ON pro_audit_logs (subject_type, subject_id, created_at DESC);

CREATE TABLE IF NOT EXISTS pro_rate_limits (
  identity_hash char(64) NOT NULL,
  route text NOT NULL,
  window_started_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count > 0),
  PRIMARY KEY (identity_hash, route, window_started_at)
);

CREATE INDEX IF NOT EXISTS pro_rate_limits_expiry_idx
  ON pro_rate_limits (expires_at);
