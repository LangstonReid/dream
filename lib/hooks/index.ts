/**
 * Custom React Hooks
 * Use camelCase for hook names, prefixed with "use"
 */

export { useAuth } from "./use-auth";
// Dreams
export {
  useCreateDream,
  useDeleteDream,
  useDream,
  useDreamsByEvent,
  useDreamsByUser,
  useUpdateDream,
} from "./use-dreams";

// Events
export {
  useActivateEvent,
  useCreateEvent,
  useDeleteEvent,
  useEvent,
  useEvents,
  useEventsByOrganizer,
  useEventsByTenant,
  useUpdateEvent,
} from "./use-events";
// Gives
export {
  useCreateGive,
  useDeleteGive,
  useGive,
  useGivesByEvent,
  useGivesByUser,
  useUpdateGive,
} from "./use-gives";
// Matches
export {
  useCreateMatch,
  useDeleteMatch,
  useMatch,
  useMatchesByEvent,
  useMatchesByUser,
  useUpdateMatchStatus,
} from "./use-matches";
export { useMediaQuery } from "./use-media-query";
