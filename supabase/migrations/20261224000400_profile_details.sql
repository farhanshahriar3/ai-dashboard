BEGIN;

-- Purpose: store the profile fields the app already shows. The form reported
-- them as saved, but there was nowhere to keep them.
-- Backward compatible: five nullable columns, no existing data changed.
-- RLS: unchanged. The existing policies allow a user to read and update only
-- their own row. Grants cover the new columns only.
-- Tests: run-auth-tests.js, "Profile".

ALTER TABLE public.profiles
    ADD COLUMN bio text CHECK (char_length(bio) <= 1000),
    ADD COLUMN department text CHECK (char_length(department) <= 120),
    ADD COLUMN location text CHECK (char_length(location) <= 120),
    ADD COLUMN timezone text CHECK (char_length(timezone) <= 60),
    ADD COLUMN avatar_theme text CHECK (char_length(avatar_theme) <= 40);

GRANT SELECT (bio, department, location, timezone, avatar_theme),
      UPDATE (bio, department, location, timezone, avatar_theme)
    ON public.profiles TO authenticated;

COMMIT;
