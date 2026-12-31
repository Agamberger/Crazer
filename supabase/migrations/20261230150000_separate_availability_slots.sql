-- ============================================================
-- Several separate slots per member and per day (« matin et soir », without the afternoon)
-- instead of a single one. Slots of the same day may touch, never overlap.
-- ============================================================
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

ALTER TABLE public.outing_availabilities
  DROP CONSTRAINT outing_availabilities_one_slot_per_day,
  ADD CONSTRAINT outing_availabilities_no_overlap EXCLUDE USING gist (
    outing_id WITH =,
    user_id WITH =,
    tsrange(day + start_time, day + end_time) WITH &&
  );

COMMENT ON CONSTRAINT outing_availabilities_no_overlap ON public.outing_availabilities IS
  'A member can be available at separate times of a day; two of their slots never overlap.';

-- Replaced a single slot per day: the hours of a day are now saved with set_my_outing_slots.
DROP FUNCTION public.set_my_outing_availability(UUID, DATE, TIME, TIME);
