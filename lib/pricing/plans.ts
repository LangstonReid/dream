/**
 * Dream's prices. One source for the landing page, the pricing page and the
 * size calculator, so a price can never disagree with itself.
 *
 * Both plans are priced by the size of the room, in bands. A band has one
 * flat price, so there is no per-seat arithmetic and no cliff where adding a
 * person makes the bill smaller. Each band's price is a per-person rate times
 * the top of the band, and the rate falls as the room grows: events $5.00,
 * $4.80, $4.20, $3.33, $2.20; communities $1.80, $1.40, $1.20, $1.00, $0.80 a
 * member each month.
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
    { upTo: 50, price: 250 },
    { upTo: 150, price: 720 },
    { upTo: 500, price: 2100 },
    { upTo: 1500, price: 4995 },
    { upTo: 5000, price: 11000 },
  ],
  community: [
    { upTo: 50, price: 90 },
    { upTo: 150, price: 210 },
    { upTo: 500, price: 600 },
    { upTo: 1500, price: 1500 },
    { upTo: 5000, price: 4000 },
  ],
};

/**
 * What Dream replaces: a person matching by hand. Reading someone's Dreams
 * and Gives, finding who fits and writing the introduction takes about six
 * minutes per person per round, at about $60 an hour of staff time.
 */
export const HAND_MATCHING = {
  minutesPerPersonPerRound: 6,
  hourlyRate: 60,
  /** Matching rounds: per event, and per month for a community. */
  rounds: { event: 3, community: 2 } satisfies Record<PlanId, number>,
};

/** Staff time a room of `people` would spend matching by hand, in dollars. */
export function staffTimeSaved(plan: PlanId, people: number): number {
  const h = HAND_MATCHING;
  return (
    ((people * h.minutesPerPersonPerRound) / 60) * h.hourlyRate * h.rounds[plan]
  );
}

/** "Up to 50", "51 to 150", ... and "Over 5,000", for every band. */
export function bandLabel(plan: PlanId, band: Band | null): string {
  if (!band) return `Over ${largestBand(plan).toLocaleString("en-US")}`;
  const from = bandFloor(plan, band);
  return from === 1
    ? `Up to ${band.upTo.toLocaleString("en-US")}`
    : `${from.toLocaleString("en-US")} to ${band.upTo.toLocaleString("en-US")}`;
}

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

/** Per-person prices keep their cents below $10: $2.33, not $2. */
export const usdEach = (value: number): string =>
  value < 10
    ? `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : usd(value);

/** Price per person at the top of a band: the best case for that price. */
export const perPersonAtTop = (band: Band): number => band.price / band.upTo;

/** Every size a host can pick, the same for both plans. */
export const SIZE_LABELS = [
  ...BANDS.community.map((b) => bandLabel("community", b)),
  bandLabel("community", null),
];

/**
 * The contact form, opened on pricing and already filled in with the plan
 * and size the host picked.
 */
export function contactForPlan(plan: PlanId, band: Band | null): string {
  const q = new URLSearchParams({
    topic: "sales",
    plan,
    size: bandLabel(plan, band),
  });
  return `/contact?${q.toString()}`;
}
