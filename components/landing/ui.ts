/**
 * The page's buttons.
 *
 * One filled colour, Dream indigo, and it belongs to the page's primary ask.
 * The one deliberate exception is the pair of doors: both are filled, because
 * the doors are the decision the page exists to offer and neither persona may
 * look like the afterthought.
 *
 * Buttons come in two skins, one for each surface. A control on the dark
 * stage never wears the paper skin, and the reverse, because a component
 * belongs to one surface or the other and never both.
 */

const base =
  "inline-flex items-center justify-center rounded-full px-[18px] py-2.5 text-lp-body-sm font-medium whitespace-nowrap transition-colors duration-150 ease-lp";

/* Paper. */
export const btnPrimary = `${base} bg-lp-primary text-white hover:bg-[color-mix(in_srgb,var(--lp-primary)_86%,black)]`;
export const btnGhost = `${base} bg-lp-primary-soft text-lp-primary hover:bg-[color-mix(in_srgb,var(--lp-primary-soft)_85%,var(--lp-primary))]`;
export const btnText = `${base} text-lp-ink-body hover:text-lp-ink`;

/* Stage. */
export const btnStagePrimary = `${base} bg-lp-primary text-white hover:bg-[color-mix(in_srgb,var(--lp-primary)_80%,white)]`;
export const btnStageGhost = `${base} bg-[var(--lp-stage-soft)] text-[var(--lp-stage-ink)] hover:bg-[color-mix(in_srgb,var(--lp-stage-soft)_60%,white)]`;
export const btnStageText = `${base} text-[var(--lp-stage-body)] hover:text-[var(--lp-stage-ink)]`;

/** One content column for every screen. */
export const column = "mx-auto w-full max-w-[1200px] px-5 md:px-6";

export const caption = "text-lp-caption uppercase";
