import type { EventSetup } from "@/lib/organizer/setup-defaults";
import type { PreviewScreen, PreviewTarget } from "../preview";

/** What every section needs, and nothing more. */
export interface SectionProps {
  draft: EventSetup;
  /** Shallow-merges the given top-level slices into the draft. */
  patch: (partial: Partial<EventSetup>) => void;
  /**
   * Points the preview at the screen a control affects, and briefly outlines
   * the element it changes, so the organizer never hunts for where it landed.
   */
  onFocusField: (screen: PreviewScreen, target: PreviewTarget) => void;
  /** Real suggestion scores, for the strictness readout. */
  suggestionScores: number[];
}
