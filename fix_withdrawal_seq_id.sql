-- Migration: Guarantee unique, atomic sequential IDs (T-1, T-2, ...) on public.withdrawals
-- Run this in your Supabase SQL Editor.

-- 1. Ensure withdrawal_seq_id column exists
ALTER TABLE public.withdrawals
ADD COLUMN IF NOT EXISTS withdrawal_seq_id BIGINT;

-- 2. Drop unique index if re-running so multi-row updates don't collide mid-statement
DROP INDEX IF EXISTS public.idx_withdrawals_seq_id;
DROP INDEX IF EXISTS public.idx_withdrawals_seq_id_unique;

-- 3. Deduplicate existing withdrawal_seq_id values while keeping the earliest row's ID intact,
--    and backfill any NULL / <= 0 / duplicate rows chronologically after the current max.
WITH ranked AS (
  SELECT
    id,
    withdrawal_seq_id,
    created_at,
    CASE
      WHEN withdrawal_seq_id IS NOT NULL AND withdrawal_seq_id > 0
      THEN ROW_NUMBER() OVER (PARTITION BY withdrawal_seq_id ORDER BY created_at ASC, id ASC)
      ELSE 2
    END AS dup_rank
  FROM public.withdrawals
),
max_valid AS (
  SELECT COALESCE(MAX(withdrawal_seq_id), 0) AS max_id
  FROM ranked
  WHERE dup_rank = 1
),
to_reassign AS (
  SELECT
    id,
    ROW_NUMBER() OVER (ORDER BY created_at ASC, id ASC) AS offset_num
  FROM ranked
  WHERE dup_rank > 1
)
UPDATE public.withdrawals w
SET withdrawal_seq_id = mv.max_id + tr.offset_num
FROM to_reassign tr, max_valid mv
WHERE w.id = tr.id;

-- 3. Create & sync a PostgreSQL sequence so new withdrawals get atomic global IDs regardless of RLS
CREATE SEQUENCE IF NOT EXISTS public.withdrawals_seq_id_seq;

SELECT setval(
  'public.withdrawals_seq_id_seq',
  GREATEST(COALESCE((SELECT MAX(withdrawal_seq_id) FROM public.withdrawals), 0), 1),
  COALESCE((SELECT MAX(withdrawal_seq_id) FROM public.withdrawals), 0) > 0
);

ALTER TABLE public.withdrawals
ALTER COLUMN withdrawal_seq_id SET DEFAULT nextval('public.withdrawals_seq_id_seq');

ALTER SEQUENCE public.withdrawals_seq_id_seq OWNED BY public.withdrawals.withdrawal_seq_id;

-- 4. Trigger ensures every INSERT gets the next sequence value (ignoring stale/duplicate client values)
CREATE OR REPLACE FUNCTION public.assign_withdrawal_seq_id()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  NEW.withdrawal_seq_id := nextval('public.withdrawals_seq_id_seq');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assign_withdrawal_seq_id ON public.withdrawals;
CREATE TRIGGER trg_assign_withdrawal_seq_id
BEFORE INSERT ON public.withdrawals
FOR EACH ROW
EXECUTE FUNCTION public.assign_withdrawal_seq_id();

-- 5. Enforce uniqueness at the database level
DROP INDEX IF EXISTS public.idx_withdrawals_seq_id;
CREATE UNIQUE INDEX IF NOT EXISTS idx_withdrawals_seq_id_unique
ON public.withdrawals(withdrawal_seq_id);

