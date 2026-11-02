-- Where the new onboarding keeps what an attendee types.
--
-- The Questions tab of the Event setup editor lets an organizer ask for
-- LinkedIn, country and Instagram, and the chip-based onboarding collects a
-- done-when and a by-when for each Dream plus the sentence parts behind every
-- Dream and Give. None of that had a column, so it would have been asked and
-- then dropped.
--
-- attendee_profiles: four optional text columns, one per optional field.
--   city and country are the two halves of "where are you".
-- dreams, gives: one `details` object for what the sentence was built from
--   (template, slots, done-when, by-when, proof, capacity). The sentence
--   itself stays in `description`, so matching and every existing read are
--   untouched. The size cap keeps the column from becoming a dumping ground.
--
-- Additive: every existing row keeps working with the defaults. Existing RLS
-- policies already cover these tables row by row, so no policy changes.
--
-- To undo: drop the six columns. Nothing else depends on them.

ALTER TABLE public.attendee_profiles
  ADD COLUMN IF NOT EXISTS linkedin  TEXT,
  ADD COLUMN IF NOT EXISTS instagram TEXT,
  ADD COLUMN IF NOT EXISTS city      TEXT,
  ADD COLUMN IF NOT EXISTS country   TEXT;

ALTER TABLE public.attendee_profiles
  ADD CONSTRAINT attendee_profiles_linkedin_len  CHECK (linkedin  IS NULL OR char_length(linkedin)  <= 200),
  ADD CONSTRAINT attendee_profiles_instagram_len CHECK (instagram IS NULL OR char_length(instagram) <= 60),
  ADD CONSTRAINT attendee_profiles_city_len      CHECK (city      IS NULL OR char_length(city)      <= 100),
  ADD CONSTRAINT attendee_profiles_country_len   CHECK (country   IS NULL OR char_length(country)   <= 100);

ALTER TABLE public.dreams
  ADD COLUMN IF NOT EXISTS details JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.gives
  ADD COLUMN IF NOT EXISTS details JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.dreams
  ADD CONSTRAINT dreams_details_shape CHECK (
    jsonb_typeof(details) = 'object' AND octet_length(details::text) <= 4000
  );

ALTER TABLE public.gives
  ADD CONSTRAINT gives_details_shape CHECK (
    jsonb_typeof(details) = 'object' AND octet_length(details::text) <= 4000
  );
