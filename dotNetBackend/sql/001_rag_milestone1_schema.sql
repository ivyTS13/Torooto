-- Torooto RAG Milestone 1 Schema (Supabase PostgreSQL + pgvector)
-- Idempotent migration script: safe to execute in Supabase SQL Editor.

CREATE EXTENSION IF NOT EXISTS vector;

-- 1. Knowledge Documents (PDF Catalog for User Guidance & Tarot Interpretations)
CREATE TABLE IF NOT EXISTS knowledge_documents (
    document_id uuid PRIMARY KEY,
    title character varying(255) NOT NULL,
    category integer NOT NULL,
    deck_id uuid NULL REFERENCES decks(deck_id) ON DELETE SET NULL,
    sha256_hash character varying(64) NOT NULL,
    file_size_bytes bigint NOT NULL DEFAULT 0,
    page_count integer NOT NULL DEFAULT 0,
    chunk_count integer NOT NULL DEFAULT 0,
    status integer NOT NULL DEFAULT 1,
    failure_reason text NULL,
    last_processed_page integer NOT NULL DEFAULT 0,
    is_deleted boolean NOT NULL DEFAULT false,
    deleted_at timestamp with time zone NULL,
    created_at timestamp with time zone NOT NULL DEFAULT timezone('utc', now()),
    updated_at timestamp with time zone NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS ix_knowledge_documents_sha256_active
    ON knowledge_documents (sha256_hash)
    WHERE is_deleted = false;

CREATE INDEX IF NOT EXISTS ix_knowledge_documents_category_status
    ON knowledge_documents (category, status)
    WHERE is_deleted = false;

-- 2. Knowledge Chunks (Hybrid Search: halfvec(768) cosine + tsvector GIN)
CREATE TABLE IF NOT EXISTS knowledge_chunks (
    chunk_id uuid PRIMARY KEY,
    document_id uuid NOT NULL REFERENCES knowledge_documents(document_id) ON DELETE CASCADE,
    chunk_index integer NOT NULL,
    page_number integer NOT NULL,
    section_heading character varying(255) NULL,
    content text NOT NULL,
    token_estimate integer NOT NULL DEFAULT 0,
    embedding halfvec(768) NULL,
    search_vector tsvector GENERATED ALWAYS AS (
        to_tsvector('english', coalesce(section_heading, '') || ' ' || content)
    ) STORED
);

CREATE INDEX IF NOT EXISTS ix_knowledge_chunks_document_id
    ON knowledge_chunks (document_id, chunk_index);

CREATE INDEX IF NOT EXISTS ix_knowledge_chunks_embedding_hnsw
    ON knowledge_chunks USING hnsw (embedding halfvec_cosine_ops)
    WITH (m = 16, ef_construction = 64);

CREATE INDEX IF NOT EXISTS ix_knowledge_chunks_search_vector_gin
    ON knowledge_chunks USING gin (search_vector);

-- 3. RAG Policy Settings (Dynamic rules controlled by Admin Settings UI)
CREATE TABLE IF NOT EXISTS rag_policy_settings (
    setting_id uuid PRIMARY KEY,
    is_enabled boolean NOT NULL DEFAULT true,
    daily_limit_per_user integer NOT NULL DEFAULT 3,
    global_daily_limit integer NOT NULL DEFAULT 300,
    cooldown_seconds integer NOT NULL DEFAULT 30,
    allow_guest_access boolean NOT NULL DEFAULT false,
    guest_daily_limit_per_ip integer NOT NULL DEFAULT 1,
    max_question_length integer NOT NULL DEFAULT 300,
    top_k integer NOT NULL DEFAULT 5,
    min_similarity_threshold double precision NOT NULL DEFAULT 0.55,
    max_output_tokens integer NOT NULL DEFAULT 700,
    max_pdf_size_mb integer NOT NULL DEFAULT 5,
    max_pdf_pages integer NOT NULL DEFAULT 80,
    primary_provider integer NOT NULL DEFAULT 1,
    enable_fallback boolean NOT NULL DEFAULT true,
    knowledge_version integer NOT NULL DEFAULT 1,
    updated_at timestamp with time zone NOT NULL DEFAULT timezone('utc', now())
);

-- Seed initial default policy row if none exists
INSERT INTO rag_policy_settings (
    setting_id, is_enabled, daily_limit_per_user, global_daily_limit,
    cooldown_seconds, allow_guest_access, guest_daily_limit_per_ip,
    max_question_length, top_k, min_similarity_threshold, max_output_tokens,
    max_pdf_size_mb, max_pdf_pages, primary_provider, enable_fallback,
    knowledge_version, updated_at
)
SELECT
    '00000000-0000-0000-0000-000000000001'::uuid,
    true, 3, 300, 30, false, 1, 300, 5, 0.55, 700, 5, 80, 1, true, 1, timezone('utc', now())
WHERE NOT EXISTS (SELECT 1 FROM rag_policy_settings);

-- 4. RAG Usage Telemetry & Quota Fallback Audit Ledger
CREATE TABLE IF NOT EXISTS rag_usage_logs (
    log_id uuid PRIMARY KEY,
    user_id uuid NULL REFERENCES users(id) ON DELETE SET NULL,
    ip_hash character varying(128) NULL,
    pile_id uuid NULL REFERENCES piles(pile_id) ON DELETE SET NULL,
    mode integer NOT NULL,
    provider_used character varying(32) NOT NULL,
    latency_ms integer NOT NULL DEFAULT 0,
    retrieved_chunk_count integer NOT NULL DEFAULT 0,
    was_success boolean NOT NULL DEFAULT true,
    created_at timestamp with time zone NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS ix_rag_usage_logs_user_created
    ON rag_usage_logs (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS ix_rag_usage_logs_created
    ON rag_usage_logs (created_at DESC);
