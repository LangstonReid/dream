/** copy-ok
 * Matching readiness strings: the 20 ready gate and the run limit.
 * Source: SRS FR-MAT-1 and FR-MAT-2.
 */
export const matchingReadiness = {
  /** Shown on the disabled start button. "12 of 20 people ready". */
  progress: "{ready} of {required} people ready",
  notEnoughReady:
    "Matching opens when {required} people are ready. Someone is ready once they finish onboarding with at least one dream and one give.",
  runLimitReached:
    "This event has used both of its matching runs for the past 7 days.",
  /** Shown when the readiness check itself fails, so the buttons are not just dead. */
  loadFailed:
    "Could not check whether matching is ready. Refresh the page and try again.",
  runsLeft: "{left} of {total} runs left",
  nextRun: "Next run available {when}",
} as const;

/** Balancing: the label on pulled-in pairs and the manual match list (FR-MAT-4, FR-MAT-7). */
export const matchingBalance = {
  addedToReach: "Below your strictness, added to reach 3",
  needsManualTitle: "Needs a manual match",
  needsManualSummary: "{n} people have fewer than 3 matches",
  needsManualSummaryOne: "1 person has fewer than 3 matches",
  needsManualRow: "{count} of 3",
} as const;

/** The run stage that writes the attendee notes (FR-MAT-8), shown while it works. */
export const matchingRunStage = {
  explaining: "Writing explanations",
} as const;

/** Why a run ended early, written to the run's error reason (FR-MAT-3). */
export const matchingRunStopped = {
  budget:
    "Matching stopped because this run reached its spend limit. It does not use one of your runs. Start matching again to continue.",
} as const;

/** The progress panel for a matching run (it survives a refresh). */
export const matchingRunPanel = {
  preparing: "Preparing matching",
  scoring: "Scoring helpfulness",
  explaining: "Writing explanations",
  completed: "Matching finished",
  failed: "Matching stopped",
  progress: "{done} of {of} pairs",
  keepsRunning: "This keeps running if you close this page.",
  suggestions: "{n} suggestions are ready to review.",
  dismiss: "Hide",
} as const;
