"use client";

import {
  type PanelLine,
  ProgressPanel,
  usePanelDismissal,
} from "@/components/organisms/progress-panel/progress-panel";
import { fill } from "@/lib/copy/account";
import { bulkAccept } from "@/lib/copy/matches";
import { useBulkAcceptJob } from "@/lib/hooks/use-bulk-accept-job";
import {
  bulkAcceptProgress,
  jobIsActive,
  panelIsVisible,
} from "@/lib/organizer/bulk-accept";

/**
 * Slides in from the right while "accept many" runs, and for a few minutes
 * after. It shows the server's progress, so it is the same after a refresh or
 * on a later visit. Hiding it never stops the job.
 */
export function BulkAcceptPanel({
  eventId,
}: {
  eventId: string;
}): React.ReactElement | null {
  const { job } = useBulkAcceptJob(eventId);
  const { mounted, now, dismissed, dismiss } = usePanelDismissal(
    "bulk-accept-dismissed",
    job?.id,
  );
  if (!mounted) return null;

  const progress = job ? bulkAcceptProgress(job) : null;
  const active = jobIsActive(job?.status);

  const lines: PanelLine[] = [];
  if (job && progress) {
    lines.push({
      text: active
        ? fill(bulkAccept.progress, { done: progress.done, of: progress.of })
        : fill(bulkAccept.summary, {
            accepted: job.accepted,
            notified: job.notified,
          }),
    });
    if (active) lines.push({ text: bulkAccept.keepsRunning });
    if (!active && job.failed > 0) {
      lines.push({
        text: fill(bulkAccept.notCreated, { n: job.failed }),
        warn: true,
      });
    }
    if (!active && job.unsent > 0) {
      lines.push({
        text: fill(bulkAccept.notSent, { n: job.unsent }),
        warn: true,
      });
    }
    if (job.status === "failed" && job.errorMessage) {
      lines.push({ text: job.errorMessage, warn: true });
    }
  }

  return (
    <ProgressPanel
      visible={panelIsVisible(job, now, dismissed)}
      active={active}
      title={
        job?.status === "failed"
          ? bulkAccept.failedTitle
          : progress?.stage === "emailing"
            ? bulkAccept.stageEmailing
            : progress?.stage === "accepting"
              ? bulkAccept.stageAccepting
              : bulkAccept.doneTitle
      }
      percent={progress?.percent ?? 0}
      lines={lines}
      dismissLabel={bulkAccept.dismiss}
      onDismiss={dismiss}
    />
  );
}
