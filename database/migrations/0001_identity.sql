-- 0001_identity.sql
-- Owner: Ayo (backend). Reviewers: Theophilus (data model), Moses (security).
--
-- Scope: identity, OTP challenges and login sessions only.
-- No wallet, ledger, payment or collection tables are created here. Those tables wait
-- for Theophilus to sign off the financial data model first (see docs/architecture/database-plan.md).

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 3 AND 120),
  email text NOT NULL CHECK (email = lower(email)),
  -- Canonical E.164 Nigerian mobile number, for example +2348034518920.
  phone text NOT NULL CHECK (phone ~ '^\+234[789][0-9]{9}$'),
  -- scrypt hash strings made by apps/api/src/utils/crypto.ts. Never plain text.
  password_hash text NOT NULL,
  pin_hash text NOT NULL,
  -- Wallet account number shown in the app. Ten digits.
  account_number text NOT NULL CHECK (account_number ~ '^[0-9]{10}$'),
  university text NOT NULL DEFAULT '',
  matric_number text,
  kyc_status text NOT NULL DEFAULT 'unverified' CHECK (kyc_status IN ('unverified', 'pending', 'verified', 'failed')),
  kyc_tier smallint NOT NULL DEFAULT 0 CHECK (kyc_tier BETWEEN 0 AND 2),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_email_unique UNIQUE (email),
  CONSTRAINT users_phone_unique UNIQUE (phone),
  CONSTRAINT users_account_number_unique UNIQUE (account_number)
);

-- Pending registrations waiting for OTP verification.
-- Rows are kept for audit until a retention job is agreed with Moses.
CREATE TABLE otp_challenges (
  registration_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  password_hash text NOT NULL,
  pin_hash text NOT NULL,
  otp_hash text NOT NULL,
  otp_expires_at timestamptz NOT NULL,
  attempts smallint NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  resend_count smallint NOT NULL DEFAULT 0 CHECK (resend_count >= 0),
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX otp_challenges_created_at_idx ON otp_challenges (created_at);

-- Login sessions. One row per login. Also used for the device list later.
CREATE TABLE sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  device_name text NOT NULL DEFAULT '',
  platform text NOT NULL DEFAULT 'mobile' CHECK (platform IN ('mobile', 'web')),
  location text NOT NULL DEFAULT '',
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX sessions_user_id_idx ON sessions (user_id);
