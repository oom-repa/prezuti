-- Zpětná vazba z appky (components/feedback.tsx → app/api/feedback) a poptávky z hledání bez volného termínu.
-- Zároveň se posílají jako issue do soukromého repa (FEEDBACK_GITHUB_REPO), sem se uloží odkaz na něj.

-- kind: bug | idea | impression (panel) nebo rating (palec po rezervaci).
CREATE TABLE feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('bug', 'idea', 'impression', 'rating')),
  topic text,            -- after_booking | shop_queue | no_slot
  rating smallint CHECK (rating IN (1, -1)),
  message text,
  author text,           -- nepovinné „Kdo jste“ (demo účet je sdílený)
  ref text,              -- ?od=jmeno z odkazu (cookie)
  user_id text,
  user_email text,
  role text,
  page_url text,
  app_version text,
  user_agent text,
  viewport text,
  last_error text,
  github_issue_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX feedback_created_at ON feedback (created_at DESC);

-- Poptávka: řidič nenašel volný termín a napsal, kdy a kde potřebuje přezout.
CREATE TABLE demands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  place text NOT NULL,
  wanted_when text NOT NULL,
  service_type text NOT NULL CHECK (service_type IN ('shop', 'mobile')),
  vehicle_class text NOT NULL CHECK (vehicle_class IN ('car', 'suv', 'van')),
  date_from date,
  date_to date,
  contact text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  ref text,
  user_id text,
  github_issue_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX demands_created_at ON demands (created_at DESC);
