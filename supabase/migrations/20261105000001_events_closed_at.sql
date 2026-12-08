-- Close event. SRS FR-EVT-6, FR-EVT-8 and section 6.
--
-- An organizer can close an event by hand. Closing stops new joins and turns
-- matching off, and leaves matches, messages and profiles as they are. The
-- stored status for a closed event stays 'archived' (the check constraint on
-- events.status is unchanged), so every existing guard that already refuses
-- writes on an archived event keeps working. This file only records when it
-- happened.
--
-- Additive and reversible: one nullable column. Events that were archived
-- before this migration get their last update time as the closing time, which
-- is the closest thing we have.
--
-- To undo: ALTER TABLE public.events DROP COLUMN closed_at;

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ;

UPDATE public.events
   SET closed_at = updated_at
 WHERE status = 'archived'
   AND closed_at IS NULL;
