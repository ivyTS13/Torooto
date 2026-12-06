-- Torooto RAG Usage Telemetry, Per-User Quotas & Security Moderation Schema
-- Idempotent migration script: safe to execute in Supabase SQL Editor.

-- 1. User moderation & per-user custom RAG limit overrides
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS custom_daily_rag_limit integer NULL,
    ADD COLUMN IF NOT EXISTS ban_reason text NULL,
    ADD COLUMN IF NOT EXISTS banned_at timestamp with time zone NULL;

-- 2. Token, cost, and masked IP preview telemetry on RAG usage logs
ALTER TABLE rag_usage_logs
    ADD COLUMN IF NOT EXISTS ip_preview character varying(64) NULL,
    ADD COLUMN IF NOT EXISTS input_tokens integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS output_tokens integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS estimated_cost_usd numeric(12, 6) NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS ix_rag_usage_logs_ip_created
    ON rag_usage_logs (ip_hash, created_at DESC);

-- 3. Active IP Blocklist for abusive / multi-account farming networks
CREATE TABLE IF NOT EXISTS blocked_ips (
    blocked_ip_id uuid PRIMARY KEY,
    ip_hash character varying(128) NOT NULL,
    ip_preview character varying(64) NULL,
    reason text NULL,
    blocked_by_user_id uuid NULL REFERENCES users(id) ON DELETE SET NULL,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamp with time zone NOT NULL DEFAULT timezone('utc', now()),
    expires_at timestamp with time zone NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS ix_blocked_ips_ip_hash_active
    ON blocked_ips (ip_hash)
    WHERE is_active = true;
