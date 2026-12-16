-- Email signups from the retail.heyordo.com footer ("Stay updated").
CREATE TABLE IF NOT EXISTS public.retail_signups (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email      text NOT NULL
             CHECK (char_length(email) <= 254 AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  source     text NOT NULL DEFAULT 'retail.heyordo.com'
             CHECK (char_length(source) <= 100),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- One row per address, whatever the capitalisation.
CREATE UNIQUE INDEX IF NOT EXISTS retail_signups_email_key ON public.retail_signups (lower(email));

ALTER TABLE public.retail_signups ENABLE ROW LEVEL SECURITY;

-- The website (anon key) may only add rows. It cannot read, change or delete them.
REVOKE ALL ON public.retail_signups FROM anon, authenticated;
GRANT INSERT (email, source) ON public.retail_signups TO anon;

CREATE POLICY "Website can add signups" ON public.retail_signups
  FOR INSERT TO anon
  WITH CHECK (true);
