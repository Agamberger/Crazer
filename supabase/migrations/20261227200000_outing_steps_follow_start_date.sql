-- ============================================================
-- Migration: outing_steps_follow_start_date
-- Description: the steps of an undated outing are planned on a default day. Choosing the date
-- used to move every earlier step to exactly that date, so that steps following each other all
-- started at the same time. They now move together:
--   * date chosen (or moved by a day or more) : the whole programme is shifted, order and gaps
--     kept, so that it begins with the outing. A programme already beginning within the 24 hours
--     after the date is left where it is.
--   * date moved by a few hours : only the steps before it move, each pushing the next one.
-- Tests : supabase/tests/database/outing_start_date_shift.test.sql
-- ============================================================
CREATE OR REPLACE FUNCTION public.align_planned_outings_with_start_date()
RETURNS TRIGGER LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_first TIMESTAMPTZ;
  v_cursor TIMESTAMPTZ := NEW.start_date;
  v_step RECORD;
BEGIN
  SELECT min(scheduled_for) INTO v_first FROM public.planned_outings
  WHERE outing_id = NEW.id AND status <> 'cancelled';

  IF OLD.start_date IS NULL
    OR NEW.start_date - OLD.start_date NOT BETWEEN INTERVAL '-23 hours' AND INTERVAL '23 hours'
  THEN
    IF v_first < NEW.start_date OR v_first >= NEW.start_date + INTERVAL '24 hours' THEN
      UPDATE public.planned_outings
      SET scheduled_for = scheduled_for + (NEW.start_date - v_first)
      WHERE outing_id = NEW.id AND status <> 'cancelled';
    END IF;
  ELSIF v_first < NEW.start_date THEN
    FOR v_step IN
      SELECT id, scheduled_for, COALESCE(duration_min, 60) AS duration_min
      FROM public.planned_outings
      WHERE outing_id = NEW.id AND status <> 'cancelled'
      ORDER BY scheduled_for, created_at, id
    LOOP
      EXIT WHEN v_step.scheduled_for >= v_cursor;
      UPDATE public.planned_outings SET scheduled_for = v_cursor WHERE id = v_step.id;
      v_cursor := v_cursor + make_interval(mins => v_step.duration_min);
    END LOOP;
  END IF;

  -- No step, even cancelled, is before the outing (check_planned_outing_scheduled_for).
  UPDATE public.planned_outings SET scheduled_for = NEW.start_date
  WHERE outing_id = NEW.id AND scheduled_for < NEW.start_date;
  RETURN NEW;
END;
$$;
