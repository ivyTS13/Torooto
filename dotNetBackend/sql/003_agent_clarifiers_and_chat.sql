-- Torooto Milestone 5: Clarifier Slot Metadata & Saved Consultation History
-- Idempotent migration script: safe to execute in Supabase SQL Editor.

-- 1. Clarifier flag and role label on drawn spread cards
ALTER TABLE public.pile_contents
    ADD COLUMN IF NOT EXISTS is_clarifier boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS slot_label text NULL;

-- 2. Persisted multi-turn AI consultation transcript on saved readings
ALTER TABLE public.piles
    ADD COLUMN IF NOT EXISTS consultation_messages jsonb NULL;
