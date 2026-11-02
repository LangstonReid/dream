-- Close two ways to put an event into an organization you do not belong to.
-- Follow-up to 20261102000001 and 20261102000002 (review comments).
--
-- 1. Insert. The events INSERT policy checked organizer_id and tenant_id but
--    not organization_id, and set_event_organization() keeps a supplied value.
--    Anyone with a session could call the database API directly with their own
--    organizer_id and tenant_id and another organization's id. The policy now
--    also requires organization_id to be the caller's own organization. The
--    trigger still fills the column when it is omitted, and that happens before
--    this check runs.
--
-- 2. Update. The UPDATE policy lets the creator through whatever the new
--    organization_id is. The app never moves an event between organizations,
--    so the column is now fixed once it has a value. Filling an empty value
--    (the backfill) is still allowed.
--
-- To undo: restore "Organizer can create events" from
-- 20261102000001/20260401000021 and drop events_lock_organization.

DROP POLICY IF EXISTS "Organizer can create events" ON public.events;
CREATE POLICY "Organizer can create events"
  ON public.events FOR INSERT TO authenticated
  WITH CHECK (
    organizer_id = auth.uid()
    AND tenant_id = public.get_my_tenant_id()
    AND organization_id = public.get_my_tenant_id()
  );

CREATE OR REPLACE FUNCTION public.lock_event_organization()
RETURNS trigger AS $$
BEGIN
  IF OLD.organization_id IS NOT NULL
     AND NEW.organization_id IS DISTINCT FROM OLD.organization_id THEN
    RAISE EXCEPTION 'An event cannot be moved to another organization';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS events_lock_organization ON public.events;
CREATE TRIGGER events_lock_organization
  BEFORE UPDATE OF organization_id ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.lock_event_organization();
