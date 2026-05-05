/**
 * Custom React Hooks
 * Use camelCase for hook names, prefixed with "use"
 */

export { useMediaQuery } from "./use-media-query";
export { useAuth } from "./use-auth";

// Events
export {
  useEvent,
  useEventsByOrganizer,
  useEventsByTenant,
  useEvents,
  useCreateEvent,
  useUpdateEvent,
  useActivateEvent,
  useDeleteEvent,
} from "./use-events";

// Dreams
export {
  useDream,
  useDreamsByEvent,
  useDreamsByUser,
  useCreateDream,
  useUpdateDream,
  useDeleteDream,
} from "./use-dreams";

// Gives
export {
  useGive,
  useGivesByEvent,
  useGivesByUser,
  useCreateGive,
  useUpdateGive,
  useDeleteGive,
} from "./use-gives";

// Matches
export {
  useMatch,
  useMatchesByEvent,
  useMatchesByUser,
  useCreateMatch,
  useUpdateMatchStatus,
  useDeleteMatch,
} from "./use-matches";
