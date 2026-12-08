"use client";

import {
  type PanelLine,
  ProgressPanel,
  usePanelDismissal,
} from "@/components/organisms/progress-panel/progress-panel";
import { fill } from "@/lib/copy/account";
import { matchingRunPanel } from "@/lib/copy/matching";
import { useMatchingRun } from "@/lib/hooks/use-matching-run";
import {
  matchingRunProgress,
  runIsActive,
  runPanelIsVisible,
} from "@/lib/organizer/matching-run-progress";

const TITLES = {
  preparing: matchingRunPanel.preparing,
  scoring: matchingRunPanel.scoring,
  explaining: matchingRunPanel.explaining,
  completed: matchingRunPanel.completed,
  failed: matchingRunPanel.failed,
} as const;

/**
 * Shows a matching run from the server, so starting matches and then
 * refreshing or leaving the page still shows where it is. Hiding it never
 * stops the run.
 */
export function MatchingRunPanel({
  eventId,
}: {
  eventId: string;
}): React.ReactElement | null {
  const { run } = useMatchingRun(eventId, { nudge: true });
  const { mounted, now, dismissed, dismiss } = usePanelDismissal(
    "matching-run-dismissed",
    run?.id,
  );
  if (!mounted) return null;

  const progress = run ? matchingRunProgress(run) : null;
  const active = runIsActive(run?.status);

  const lines: PanelLine[] = [];
  if (run && progress) {
    if (progress.stage === "scoring") {
      lines.push({
        text: fill(matchingRunPanel.progress, {
          done: progress.done,
          of: progress.of,
        }),
      });
    }
    if (progress.stage === "completed") {
      lines.push({
        text: fill(matchingRunPanel.suggestions, { n: run.surfacedCandidates }),
      });
    }
    if (active) lines.push({ text: matchingRunPanel.keepsRunning });
    if (run.status === "failed" && run.errorMessage) {
      lines.push({ text: run.errorMessage, warn: true });
    }
  }

  return (
    <ProgressPanel
      visible={runPanelIsVisible(run, now, dismissed)}
      active={active}
      title={progress ? TITLES[progress.stage] : matchingRunPanel.preparing}
      percent={progress?.percent ?? 0}
      lines={lines}
      dismissLabel={matchingRunPanel.dismiss}
      onDismiss={dismiss}
    />
  );
}
