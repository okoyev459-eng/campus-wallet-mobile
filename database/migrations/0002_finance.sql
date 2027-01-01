-- 0002_finance.sql
-- Owner: Ayo (backend implementation). Financial model to be signed off by Theophilus
-- (wallet/ledger) and Moses (security). See docs/architecture/database-plan.md.
--
-- Money is always integer kobo. Every completed money movement posts balanced double-entry
-- ledger rows (sum of debits = sum of credits) inside one database transaction.
-- Customer money sits in user wallet accounts; external clearing sits in system accounts.

-- Banks (NIP codes) used by the transfer form. GET /banks reads this table.
CREATE TABLE banks (
  code text PRIMARY KEY,
  name text NOT NULL
);

INSERT INTO banks (code, name) VALUES
  ('058', 'GTBank'),
  ('044', 'Access Bank'),
  ('057', 'Zenith Bank'),
  ('033', 'United Bank for Africa (UBA)'),
  ('011', 'First Bank of Nigeria'),
  ('50211', 'Kuda Microfinance Bank'),
  ('999992', 'OPay')
ON CONFLICT (code) DO NOTHING;

-- Campus collections (dues and levies). Created by the school admin in a later module.
-- For development these sample collections are seeded.
CREATE TABLE collections (
  id text PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL,
  category text NOT NULL,
  amount_kobo bigint NOT NULL CHECK (amount_kobo > 0),
  due_date timestamptz NOT NULL,
  session text NOT NULL,
  payee_name text NOT NULL DEFAULT 'University of Lagos',
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO collections (id, title, description, category, amount_kobo, due_date, session) VALUES
  ('col_faculty_dues', 'Faculty of Science Dues 2026/27',
   'Annual faculty dues for the 2026/2027 academic session. It covers faculty events, journal access and lab consumables.',
   'Faculty dues', 250000, '2027-01-31T23:59:00.000Z', '2026/2027'),
  ('col_hostel_levy', 'Hostel Maintenance Levy',
   'Levy for hostel repairs, water supply and common room maintenance this session.',
   'Hostel', 150000, '2027-01-15T23:59:00.000Z', '2026/2027'),
  ('col_sug_dues', 'Student Union Government Dues',
   'Student Union Government dues for the 2026/2027 session.',
   'Union dues', 100000, '2027-02-28T23:59:00.000Z', '2026/2027'),
  ('col_dept_fee', 'Departmental Association Fee',
   'Departmental association fee for seminars, sports and end-of-session activities.',
   'Department', 120000, '2027-01-20T23:59:00.000Z', '2026/2027'),
  ('col_library_levy', 'Library & ICT Levy',
   'Library and ICT levy for the first semester.',
   'University levy', 80000, '2026-11-30T23:59:00.000Z', '2026/2027')
ON CONFLICT (id) DO NOTHING;

-- Chart of accounts for the ledger.
-- User wallets: one 'main' and one 'vault' account per user.
-- System accounts: clearing accounts for external money flows.
CREATE TABLE ledger_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users (id),
  wallet text,
  code text NOT NULL UNIQUE,
  kind text NOT NULL CHECK (kind IN ('user_wallet', 'system')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ledger_accounts_owner_check CHECK (
    (kind = 'user_wallet' AND user_id IS NOT NULL AND wallet IN ('main', 'vault'))
    OR (kind = 'system' AND user_id IS NULL AND wallet IS NULL)
  )
);

CREATE UNIQUE INDEX ledger_accounts_user_wallet_unique
  ON ledger_accounts (user_id, wallet)
  WHERE user_id IS NOT NULL;

INSERT INTO ledger_accounts (user_id, wallet, code, kind) VALUES
  (NULL, NULL, 'system:deposits', 'system'),
  (NULL, NULL, 'system:provider_settlement', 'system'),
  (NULL, NULL, 'system:collections', 'system'),
  (NULL, NULL, 'system:qr_clearing', 'system')
ON CONFLICT (code) DO NOTHING;

-- One row per user-visible transaction. amount_kobo and fee_kobo are integer kobo.
CREATE TABLE ledger_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users (id),
  reference text NOT NULL UNIQUE,
  type text NOT NULL CHECK (type IN (
    'transfer', 'qr_receive', 'qr_send', 'vault_move', 'deposit',
    'airtime', 'data', 'electricity', 'tv', 'internet', 'collection'
  )),
  direction text NOT NULL CHECK (direction IN ('in', 'out')),
  title text NOT NULL,
  status text NOT NULL CHECK (status IN ('pending', 'completed', 'failed')),
  status_note text,
  amount_kobo bigint NOT NULL CHECK (amount_kobo > 0),
  fee_kobo bigint NOT NULL DEFAULT 0 CHECK (fee_kobo >= 0),
  wallet text NOT NULL CHECK (wallet IN ('main', 'vault')),
  counterparty_name text,
  counterparty_bank text,
  counterparty_account text,
  remark text,
  details jsonb,
  simulated boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX ledger_transactions_user_created_idx ON ledger_transactions (user_id, created_at DESC);
CREATE INDEX ledger_transactions_status_idx ON ledger_transactions (status);

-- Double-entry lines. Each ledger_transaction journal must balance: debits = credits.
CREATE TABLE ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid NOT NULL REFERENCES ledger_transactions (id),
  account_id uuid NOT NULL REFERENCES ledger_accounts (id),
  direction text NOT NULL CHECK (direction IN ('debit', 'credit')),
  amount_kobo bigint NOT NULL CHECK (amount_kobo > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ledger_entries_account_idx ON ledger_entries (account_id);
CREATE INDEX ledger_entries_transaction_idx ON ledger_entries (transaction_id);

-- Idempotency records for money POST requests (user + key + request hash + response).
CREATE TABLE idempotency_keys (
  user_id uuid NOT NULL REFERENCES users (id),
  key text NOT NULL,
  request_hash text NOT NULL,
  status_code integer NOT NULL,
  response_body jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);

-- Offline QR vouchers. A pending 'qr_send' transaction reserves the amount in the sender's
-- Offline Vault (available vault = vault balance - pending qr_send amounts).
CREATE TABLE qr_vouchers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_user_id uuid NOT NULL REFERENCES users (id),
  code text NOT NULL UNIQUE,
  payload text NOT NULL,
  amount_kobo bigint NOT NULL CHECK (amount_kobo > 0),
  note text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'scanned', 'expired', 'cancelled')),
  transaction_id uuid REFERENCES ledger_transactions (id),
  scanned_by_user_id uuid REFERENCES users (id),
  scanned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE INDEX qr_vouchers_sender_idx ON qr_vouchers (sender_user_id);

-- Campus collection payments. One payment per student per collection.
CREATE TABLE collection_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id text NOT NULL REFERENCES collections (id),
  user_id uuid NOT NULL REFERENCES users (id),
  transaction_id uuid NOT NULL REFERENCES ledger_transactions (id),
  paid_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT collection_payments_once UNIQUE (collection_id, user_id)
);

-- In-app notifications.
CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('transaction', 'security', 'dues', 'system')),
  transaction_id uuid REFERENCES ledger_transactions (id),
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notifications_user_created_idx ON notifications (user_id, created_at DESC);

-- User settings. One row per user, created on first read.
CREATE TABLE user_settings (
  user_id uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  biometric_login boolean NOT NULL DEFAULT true,
  biometric_transfers boolean NOT NULL DEFAULT true,
  notify_transactions boolean NOT NULL DEFAULT true,
  notify_dues boolean NOT NULL DEFAULT true,
  notify_reminders boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
