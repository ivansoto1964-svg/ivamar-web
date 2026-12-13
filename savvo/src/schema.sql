CREATE TABLE IF NOT EXISTS accounts (
  id text PRIMARY KEY, email text NOT NULL UNIQUE, password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin','merchant')),
  created_at timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE IF NOT EXISTS merchants (
  account_id text PRIMARY KEY REFERENCES accounts(id),
  slug text NOT NULL UNIQUE, name text NOT NULL, city text NOT NULL,
  region text NOT NULL, website text NOT NULL DEFAULT '',
  description_es text NOT NULL DEFAULT '', description_en text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','suspended')),
  reviewed_at timestamptz, created_at timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE IF NOT EXISTS sessions (
  id_hash text PRIMARY KEY, account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS collections (
  id text PRIMARY KEY, title_es text NOT NULL, title_en text NOT NULL,
  description_es text NOT NULL, description_en text NOT NULL,
  image text NOT NULL DEFAULT '', url text NOT NULL DEFAULT '',
  provider text NOT NULL DEFAULT 'amazon', affiliate boolean NOT NULL DEFAULT true,
  active boolean NOT NULL DEFAULT true, position integer NOT NULL DEFAULT 0,
  clicks integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id text PRIMARY KEY, collection_id text NOT NULL REFERENCES collections(id),
  title_es text NOT NULL, title_en text NOT NULL,
  description_es text NOT NULL, description_en text NOT NULL,
  image text NOT NULL DEFAULT '', url text NOT NULL,
  provider text NOT NULL, affiliate boolean NOT NULL DEFAULT true,
  active boolean NOT NULL DEFAULT true, clicks integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS products_collection_idx ON products(collection_id);

CREATE TABLE IF NOT EXISTS offers (
  id text PRIMARY KEY, merchant_id text NOT NULL REFERENCES merchants(account_id),
  title_es text NOT NULL, title_en text NOT NULL,
  description_es text NOT NULL, description_en text NOT NULL,
  category text NOT NULL, kind text NOT NULL CHECK (kind IN ('deal','coupon')),
  discount text NOT NULL, url text NOT NULL DEFAULT '',
  starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
  claim_limit integer NOT NULL CHECK (claim_limit BETWEEN 1 AND 10000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','published','closed','rejected','archived')),
  created_at timestamptz NOT NULL DEFAULT (now())
);
CREATE INDEX IF NOT EXISTS offers_public_idx ON offers(status, ends_at, starts_at);
CREATE INDEX IF NOT EXISTS offers_merchant_idx ON offers(merchant_id);

CREATE TABLE IF NOT EXISTS claims (
  code text PRIMARY KEY, offer_id text NOT NULL REFERENCES offers(id),
  visitor_hash text NOT NULL, claimed_at timestamptz NOT NULL DEFAULT (now()),
  redeemed_at timestamptz, redeemed_by text REFERENCES accounts(id),
  UNIQUE(offer_id, visitor_hash)
);
CREATE INDEX IF NOT EXISTS claims_offer_idx ON claims(offer_id);

CREATE TABLE IF NOT EXISTS site_links (
  id text PRIMARY KEY, url text NOT NULL, clicks integer NOT NULL DEFAULT 0
);
