-- Initial design schema. Apply to a fresh local demo database only.
-- API authorization, institution isolation, encryption/key management and migrations must precede real data ingestion.
CREATE TABLE institutions (
 id uuid PRIMARY KEY, name text NOT NULL UNIQUE, msp_id text UNIQUE,
 status text NOT NULL CHECK (status IN ('PENDING','APPROVED','SUSPENDED')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE users (
 id uuid PRIMARY KEY, institution_id uuid REFERENCES institutions(id),
 email_ciphertext bytea NOT NULL, email_lookup_hmac bytea UNIQUE NOT NULL,
 password_hash text NOT NULL,
 role text NOT NULL CHECK (role IN ('CUSTOMER','BANK_OFFICER','ADMIN','AUDITOR')),
 disabled boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 CHECK (role <> 'BANK_OFFICER' OR institution_id IS NOT NULL)
);
CREATE TABLE kyc_applications (
 id uuid PRIMARY KEY, subject_id uuid NOT NULL REFERENCES users(id), issuer_id uuid NOT NULL REFERENCES institutions(id),
 status text NOT NULL CHECK(status IN ('DRAFT','SUBMITTED','APPROVED','REJECTED')),
 encrypted_claims bytea NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE documents (
 id uuid PRIMARY KEY, application_id uuid NOT NULL REFERENCES kyc_applications(id),
 encrypted_object_key text NOT NULL, ciphertext_commitment bytea NOT NULL,
 wrapped_data_key bytea NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE credentials (
 id uuid PRIMARY KEY, subject_id uuid NOT NULL REFERENCES users(id), issuer_id uuid NOT NULL REFERENCES institutions(id),
 application_id uuid NOT NULL REFERENCES kyc_applications(id), version integer NOT NULL CHECK(version>0),
 encrypted_signed_credential bytea NOT NULL, opaque_ledger_reference uuid UNIQUE NOT NULL,
 commitment bytea NOT NULL, status text NOT NULL CHECK(status IN ('ACTIVE','REVOKED','SUPERSEDED','EXPIRED')),
 issued_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL,
 UNIQUE(subject_id,issuer_id,version), CHECK(expires_at>issued_at)
);
CREATE TABLE privacy_policies (
 id uuid PRIMARY KEY, purpose text NOT NULL, version integer NOT NULL CHECK(version>0),
 allowed_claim_types text[] NOT NULL, enabled boolean NOT NULL DEFAULT false, UNIQUE(purpose,version)
);
CREATE TABLE consent_requests (
 id uuid PRIMARY KEY, subject_id uuid NOT NULL REFERENCES users(id), institution_id uuid NOT NULL REFERENCES institutions(id),
 policy_id uuid NOT NULL REFERENCES privacy_policies(id), purpose text NOT NULL,
 encrypted_requested_claim_types bytea NOT NULL, requested_validity_seconds integer NOT NULL CHECK(requested_validity_seconds>0),
 status text NOT NULL CHECK(status IN ('PENDING','GRANTED','DENIED')), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE consent_grants (
 id uuid PRIMARY KEY, request_id uuid NOT NULL REFERENCES consent_requests(id) UNIQUE,
 credential_id uuid NOT NULL REFERENCES credentials(id),
 institution_id uuid NOT NULL REFERENCES institutions(id), encrypted_claim_types bytea NOT NULL,
 status text NOT NULL CHECK(status IN ('GRANTED','REVOKED','EXPIRED','SUPERSEDED')),
 granted_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL,
 max_uses integer NOT NULL CHECK(max_uses>0), uses integer NOT NULL DEFAULT 0 CHECK(uses>=0),
 CHECK(uses<=max_uses), CHECK(expires_at>granted_at)
);
CREATE TABLE verification_challenges (
 id uuid PRIMARY KEY, institution_id uuid NOT NULL REFERENCES institutions(id), grant_id uuid REFERENCES consent_grants(id),
 nonce_digest bytea NOT NULL UNIQUE, expires_at timestamptz NOT NULL, used_at timestamptz
);
CREATE TABLE audit_events (
 id uuid PRIMARY KEY, encrypted_details bytea NOT NULL, event_commitment bytea NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE blockchain_receipts (
 id uuid PRIMARY KEY, event_id uuid UNIQUE NOT NULL REFERENCES audit_events(id),
 transaction_id text UNIQUE NOT NULL, committed_at timestamptz NOT NULL
);
CREATE TABLE fraud_alerts (
 id uuid PRIMARY KEY, institution_id uuid REFERENCES institutions(id),
 encrypted_details bytea NOT NULL, status text NOT NULL CHECK(status IN ('OPEN','REVIEWED','DISMISSED')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX consent_grants_status_expiry ON consent_grants(status,expires_at);
CREATE INDEX credential_status_expiry ON credentials(status,expires_at);
CREATE INDEX audit_events_time ON audit_events(created_at DESC);
