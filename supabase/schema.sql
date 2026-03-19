-- ============================================================
-- Table 1: cases
-- Stores all clinical notes imported from the CSV.
-- ============================================================
CREATE TABLE IF NOT EXISTS public.cases (
  id         BIGSERIAL PRIMARY KEY,
  case_id    INTEGER UNIQUE NOT NULL,   -- original ID from CSV
  case_title TEXT    NOT NULL,
  case_doi   TEXT,
  case_text  TEXT    NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Allow authenticated users to read cases (read-only)
ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read cases"
  ON public.cases
  FOR SELECT
  TO authenticated
  USING (true);


-- ============================================================
-- Table 2: annotations
-- Stores each user's must-not-miss diagnoses for each case.
-- ============================================================
CREATE TABLE IF NOT EXISTS public.annotations (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id    INTEGER     NOT NULL REFERENCES public.cases(case_id) ON DELETE CASCADE,
  user_id    UUID        NOT NULL REFERENCES auth.users(id)         ON DELETE CASCADE,
  diagnoses  TEXT[]      NOT NULL DEFAULT '{}',  -- array of up to 3 diagnosis strings
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE (case_id, user_id)   -- one annotation per (case, user)
);

-- Automatically keep updated_at fresh
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER annotations_updated_at
  BEFORE UPDATE ON public.annotations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Row Level Security: users can only see/edit their own annotations
ALTER TABLE public.annotations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own annotations"
  ON public.annotations
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own annotations"
  ON public.annotations
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own annotations"
  ON public.annotations
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
