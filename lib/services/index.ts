/**
 * Supabase service layer — re-exports all services.
 * Import from '@/services/supabase' to access any service.
 *
 * Usage:
 *   import { usersService, eventsService } from '@/services/supabase';
 *   const supabase = createClient(cookies());
 *   const { data, error } = await usersService.getUser(supabase, id);
 */

export { activityLogService } from "./activity-log.service";
export { attendeesService } from "./attendees.service";
export { dreamsService } from "./dreams.service";
export { emailLogService } from "./email-log.service";
export { eventsService } from "./events.service";
export { givesService } from "./gives.service";
export {
  type ManualMatchBatchResult,
  type ManualMatchingData,
  manualMatchesService,
} from "./manual-matches.service";
export { matchSuggestionsService } from "./match-suggestions.service";
export { matchesService } from "./matches.service";
export { matchingRunsService } from "./matching-runs.service";
// Re-export the ServiceResult type
export type { ServiceResult } from "./users.service";
export { usersService } from "./users.service";
