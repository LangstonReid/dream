-- retrieve_matching_candidates does an event's whole nearest-neighbour search in
-- one statement. At 300 attendees it can pass the API's default statement
-- timeout, which fails the step and costs a retry before scoring starts. Give
-- the function its own limit. Nothing else about it changes.
ALTER FUNCTION public.retrieve_matching_candidates(UUID, UUID, INTEGER)
  SET statement_timeout = '120s';
