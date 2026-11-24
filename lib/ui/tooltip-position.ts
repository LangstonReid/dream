export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const MARGIN = 8;
const GAP = 6;

/**
 * Where to draw a tooltip, in viewport coordinates. It sits on the preferred
 * side of the trigger, flips to the other side when there is no room and the
 * other side has more, and is moved sideways so it never leaves the window.
 */
export function placeTooltip(
  trigger: Box,
  tip: { width: number; height: number },
  viewport: { width: number; height: number },
  preferred: "top" | "bottom",
): { top: number; left: number; side: "top" | "bottom" } {
  const roomAbove = trigger.top - GAP - MARGIN;
  const roomBelow =
    viewport.height - (trigger.top + trigger.height) - GAP - MARGIN;

  let side = preferred;
  if (side === "top" && tip.height > roomAbove && roomBelow > roomAbove) {
    side = "bottom";
  } else if (
    side === "bottom" &&
    tip.height > roomBelow &&
    roomAbove > roomBelow
  ) {
    side = "top";
  }

  const top =
    side === "top"
      ? trigger.top - GAP - tip.height
      : trigger.top + trigger.height + GAP;

  const centered = trigger.left + trigger.width / 2 - tip.width / 2;
  const maxLeft = Math.max(MARGIN, viewport.width - tip.width - MARGIN);
  const left = Math.min(Math.max(centered, MARGIN), maxLeft);

  return { top, left, side };
}
