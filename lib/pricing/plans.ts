/**
 * Dream's prices. One source for the landing page, the pricing page and the
 * size calculator, so a price can never disagree with itself.
 *
 * Both plans are priced by the size of the room, in bands. A band has one
 * flat price, so there is no per-seat arithmetic and no cliff where adding a
 * person makes the bill smaller. The price per person falls as the room grows.
 * Past the largest band we price the room with the host.
 */

export type PlanId = "event" | "community";

export interface Band {
  /** Largest room this band covers. */
  upTo: number;
  /** US dollars: once for an event, per month for a community. */
  price: number;
}

export const BANDS: Record<PlanId, Band[]> = {
  event: [
    { upTo: 50, price: 2500 },
    { upTo: 150, price: 5000 },
    { upTo: 400, price: 9500 },
    { upTo: 1000, price: 18000 },
    { upTo: 2500, price: 32000 },
  ],
  community: [
    { upTo: 50, price: 900 },
    { upTo: 150, price: 1800 },
    { upTo: 400, price: 3200 },
    { upTo: 1000, price: 5500 },
  ],
};

/** Yearly community billing: twelve months for the price of ten. */
export const YEARLY_MONTHS_PAID = 10;

export const largestBand = (plan: PlanId): number =>
  BANDS[plan][BANDS[plan].length - 1].upTo;

/** The band a room of `people` falls in, or null when it needs a custom plan. */
export function bandFor(plan: PlanId, people: number): Band | null {
  const size = Math.max(1, Math.ceil(people));
  return BANDS[plan].find((b) => size <= b.upTo) ?? null;
}

/** The smallest band's lower edge, for "51 to 150 people". */
export function bandFloor(plan: PlanId, band: Band): number {
  const i = BANDS[plan].indexOf(band);
  return i <= 0 ? 1 : BANDS[plan][i - 1].upTo + 1;
}

export const usd = (value: number): string =>
  `$${Math.round(value).toLocaleString("en-US")}`;

/** Price per person at the top of a band: the best case for that price. */
export const perPersonAtTop = (band: Band): number => band.price / band.upTo;
