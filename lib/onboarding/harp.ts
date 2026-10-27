/**
 * The Dream harp: data and tuning for the welcome page graphic.
 *
 * Ported verbatim from the reference build (`dream-harp.html`) that shipped
 * with the harp brief. 144 invented asks and offers, 72 of each, each strung to
 * one or two of the 17 categories. Fictional on purpose: the graphic shows
 * before a guest has agreed to anything, so it must never be wired to real
 * attendee data without a separate decision.
 *
 * The category hues are category identity, not theme, which is why they are
 * the only literal colours the graphic uses and why the organizer's theme
 * never recolours them.
 */

import type { CategoryKey } from "./types";

export type HarpKind = "dream" | "give";

export interface HarpCategory {
  key: CategoryKey;
  /** Sentence case. Uppercased where it is drawn, never in the string. */
  label: string;
  hue: string;
}

export interface HarpItem {
  /** Stable across releases; used as `item_key` in analytics. */
  key: string;
  text: string;
  kind: HarpKind;
  /** One or two categories. Single-category items are paired below. */
  cats: CategoryKey[];
}

/** In chip order, which is also their order around the right of the ring. */
export const HARP_CATEGORIES: HarpCategory[] = [
  { key: "investors", label: "Investors", hue: "#5B3BE8" },
  { key: "customers", label: "Customers", hue: "#2A9D8F" },
  { key: "cofounder", label: "Cofounder", hue: "#D9694F" },
  { key: "hiring", label: "Hiring", hue: "#3A4FB8" },
  { key: "job", label: "Job", hue: "#B8862B" },
  { key: "mentor", label: "Mentor", hue: "#8A3A6B" },
  { key: "feedback", label: "Feedback", hue: "#4F8FC0" },
  { key: "learning", label: "Learning", hue: "#7A8B3A" },
  { key: "intro", label: "Intro", hue: "#C2617A" },
  { key: "advice", label: "Advice", hue: "#5C6B7A" },
  { key: "help", label: "Help", hue: "#A4442B" },
  { key: "partners", label: "Partners", hue: "#4F7A5A" },
  { key: "collab", label: "Collab", hue: "#C9A227" },
  { key: "space_tools", label: "Space & tools", hue: "#6B3FA0" },
  { key: "stage", label: "Stage", hue: "#B8835C" },
  { key: "life", label: "Life", hue: "#8FA89C" },
  { key: "impact", label: "Impact", hue: "#571E2A" },
];

/**
 * Seven hues are too deep to read on the dark ground; these replace them
 * there. Every other hue is used as is in both themes.
 */
export const HARP_DARK_LIFT: Record<string, string> = {
  "#571E2A": "#B6606F",
  "#5C6B7A": "#9AAABB",
  "#4F7A5A": "#7FB48D",
  "#3A4FB8": "#8494F0",
  "#6B3FA0": "#A98BE0",
  "#8A3A6B": "#CC7FB4",
  "#A4442B": "#E0866E",
};

/**
 * A single-category item also gets strung to a related category, so the
 * weave is dense (about 290 strings) rather than a sparse fan.
 */
const RELATED: Record<CategoryKey, CategoryKey> = {
  investors: "intro",
  customers: "partners",
  cofounder: "advice",
  hiring: "intro",
  job: "advice",
  mentor: "advice",
  feedback: "advice",
  learning: "mentor",
  intro: "advice",
  advice: "mentor",
  help: "advice",
  partners: "customers",
  collab: "partners",
  space_tools: "help",
  stage: "collab",
  life: "collab",
  impact: "help",
};

const RAW: [text: string, kind: HarpKind, cats: CategoryKey[]][] = [
  ["meet angels who back consumer health", "dream", ["investors", "intro"]],
  ["intro to three angels in consumer health", "give", ["intro", "investors"]],
  ["close a $500k seed round", "dream", ["investors"]],
  ["a $25k angel check for a first-time founder", "give", ["investors"]],
  ["land first ten paying customers", "dream", ["customers"]],
  ["be your first paying customer for dev tooling", "give", ["customers"]],
  ["pilot with two hospital systems", "dream", ["customers", "intro"]],
  ["a pilot inside our 300-person company", "give", ["customers"]],
  ["find a technical cofounder", "dream", ["cofounder"]],
  ["cofound something in climate hardware", "give", ["cofounder"]],
  ["hire a founding engineer", "dream", ["hiring", "intro"]],
  ["refer two senior mobile engineers", "give", ["hiring", "intro"]],
  ["a design lead who has shipped mobile", "dream", ["hiring"]],
  ["hire a junior designer this quarter", "give", ["hiring"]],
  ["a product role at a climate company", "dream", ["job"]],
  ["a product internship at my startup", "give", ["job"]],
  ["a mentor who has sold a company", "dream", ["mentor"]],
  ["a PM role, remote, starting January", "give", ["job", "hiring"]],
  ["monthly time with a second-time founder", "dream", ["mentor"]],
  ["mentor a founder through their first sale", "give", ["mentor"]],
  ["honest feedback on my pitch", "dream", ["feedback"]],
  ["monthly office hours on GTM", "give", ["mentor", "advice"]],
  ["a teardown of my onboarding", "dream", ["feedback"]],
  ["a line-by-line teardown of your deck", "give", ["feedback"]],
  ["learn to read a cap table", "dream", ["learning"]],
  ["usability tests with real teachers", "give", ["feedback", "customers"]],
  ["learn enough SQL to be dangerous", "dream", ["learning"]],
  ["teach you enough SQL in three sessions", "give", ["learning"]],
  ["an intro to Sequoia's seed team", "dream", ["intro", "investors"]],
  ["a weekend crash course in Figma", "give", ["learning"]],
  ["an intro to a Shopify partner manager", "dream", ["intro", "partners"]],
  ["intro to Shopify's partnerships lead", "give", ["intro", "partners"]],
  ["advice on pricing a B2B pilot", "dream", ["advice"]],
  ["pricing advice for B2B pilots", "give", ["advice"]],
  ["advice on leaving my job well", "dream", ["advice", "job"]],
  ["advice on raising in Europe", "give", ["advice", "investors"]],
  ["help migrating off Firebase", "dream", ["help"]],
  ["build your landing page in a weekend", "give", ["help"]],
  ["someone to co-write a grant", "dream", ["help", "investors"]],
  ["write your first grant application with you", "give", ["help"]],
  ["a distribution partner in LATAM", "dream", ["partners"]],
  ["distribute your product in Mexico", "give", ["partners"]],
  ["a university to pilot with", "dream", ["partners", "customers"]],
  ["partner on a university pilot", "give", ["partners", "customers"]],
  ["collaborate on a podcast season", "dream", ["collab"]],
  ["co-produce a podcast season", "give", ["collab"]],
  ["co-host a founders dinner in Austin", "dream", ["collab", "stage"]],
  ["co-host a dinner series in Austin", "give", ["collab", "stage"]],
  ["a desk in a hardware lab", "dream", ["space_tools"]],
  ["a desk in our hardware lab, weekdays", "give", ["space_tools"]],
  ["studio time for a product shoot", "dream", ["space_tools"]],
  ["our photo studio, two days a month", "give", ["space_tools"]],
  ["a stage at a 500-person conference", "dream", ["stage"]],
  ["a speaking slot at our 600-person conference", "give", ["stage"]],
  ["a slot on a top-50 podcast", "dream", ["stage"]],
  ["a guest spot on my podcast", "give", ["stage"]],
  ["a running partner for a marathon", "dream", ["life"]],
  ["run with you, marathon pace", "give", ["life"]],
  ["a climbing crew on weekends", "dream", ["life"]],
  ["a climbing crew, Saturdays", "give", ["life"]],
  ["bring coding to my old high school", "dream", ["impact"]],
  ["teach a coding workshop at your school", "give", ["impact"]],
  ["a board seat at a youth nonprofit", "dream", ["impact"]],
  ["pro bono legal hours for nonprofits", "give", ["impact", "help"]],
  ["a lead investor for our pre-seed", "dream", ["investors"]],
  ["lead a pre-seed round up to $250k", "give", ["investors"]],
  ["three enterprise design partners", "dream", ["customers"]],
  ["be a design partner for HR software", "give", ["customers"]],
  ["a cofounder with hardware chops", "dream", ["cofounder", "space_tools"]],
  ["cofound in fintech infrastructure", "give", ["cofounder"]],
  ["our first sales hire", "dream", ["hiring"]],
  ["refer a sales leader who just left Rippling", "give", ["hiring", "intro"]],
  ["a chief of staff role", "dream", ["job"]],
  ["a growth role on my team", "give", ["job"]],
  ["a mentor in consumer fintech", "dream", ["mentor"]],
  ["mentor first-time hardware founders", "give", ["mentor", "space_tools"]],
  [
    "feedback on my first hardware prototype",
    "dream",
    ["feedback", "space_tools"],
  ],
  [
    "prototype feedback from a mechanical engineer",
    "give",
    ["feedback", "space_tools"],
  ],
  ["learn to run a proper board meeting", "dream", ["learning"]],
  ["teach you to run a board meeting", "give", ["learning"]],
  ["meet the head of platform at Stripe", "dream", ["intro"]],
  ["intro to Stripe's platform team", "give", ["intro"]],
  ["advice on a cofounder split", "dream", ["advice", "cofounder"]],
  [
    "advice on splitting equity with a cofounder",
    "give",
    ["advice", "cofounder"],
  ],
  ["help with my SOC 2", "dream", ["help"]],
  ["help you through SOC 2 in six weeks", "give", ["help"]],
  ["a retail partner for a first drop", "dream", ["partners"]],
  ["get your product into 12 boutiques", "give", ["partners"]],
  ["collab on an open-source model", "dream", ["collab"]],
  ["collaborate on an open-source model", "give", ["collab"]],
  ["a room for a 40-person workshop", "dream", ["space_tools", "stage"]],
  ["a 60-person event space downtown", "give", ["space_tools", "stage"]],
  ["speak at my alma mater", "dream", ["stage", "impact"]],
  ["book you at your alma mater", "give", ["stage", "impact"]],
  ["a mentor for my first management role", "dream", ["mentor", "job"]],
  ["mentor a new manager, biweekly", "give", ["mentor", "job"]],
  ["a warm intro to a16z speedrun", "dream", ["intro", "investors"]],
  ["warm intro to a16z speedrun", "give", ["intro", "investors"]],
  ["someone to review my YC application", "dream", ["feedback", "advice"]],
  ["review your YC application, fast", "give", ["feedback", "advice"]],
  ["learn how to film short-form well", "dream", ["learning", "collab"]],
  ["teach short-form video from scratch", "give", ["learning", "collab"]],
  ["a dentist who takes new patients", "dream", ["life"]],
  ["my dentist takes new patients, intro", "give", ["life", "intro"]],
  ["an apartment near Silver Lake", "dream", ["life"]],
  ["a sublet in Silver Lake this fall", "give", ["life"]],
  ["volunteer legal help for a coop", "dream", ["help", "impact"]],
  ["legal setup for a worker coop", "give", ["help", "impact"]],
  ["a beta group of 200 teachers", "dream", ["customers", "impact"]],
  ["200 teachers in my network for a beta", "give", ["customers", "impact"]],
  ["a place to test drones at night", "dream", ["space_tools"]],
  ["night access to our test field", "give", ["space_tools"]],
  ["a keynote slot for our launch", "dream", ["stage"]],
  ["a keynote slot at our spring summit", "give", ["stage"]],
  ["my first angel check into someone else", "dream", ["investors", "impact"]],
  ["help you write your first angel check", "give", ["investors", "advice"]],
  ["a cofounder in Nairobi", "dream", ["cofounder"]],
  ["cofound something out of Nairobi", "give", ["cofounder"]],
  ["find a product design job in LA", "dream", ["job"]],
  ["hire a product designer in LA", "give", ["hiring", "job"]],
  ["someone to teach me Figma properly", "dream", ["learning"]],
  ["teach Figma properly, four sessions", "give", ["learning"]],
  ["a contract manufacturer in Shenzhen", "dream", ["partners", "space_tools"]],
  [
    "intro to my contract manufacturer in Shenzhen",
    "give",
    ["partners", "space_tools"],
  ],
  ["a co-author for a research paper", "dream", ["collab", "learning"]],
  ["co-author a paper on matching systems", "give", ["collab", "learning"]],
  ["honest notes on my deck by Friday", "dream", ["feedback"]],
  ["notes on your deck by Friday", "give", ["feedback"]],
  ["a marketing partner for a fashion launch", "dream", ["partners"]],
  ["marketing for a fashion launch", "give", ["partners"]],
  ["advice from someone who sold to Google", "dream", ["advice", "mentor"]],
  ["advice from selling my company to Google", "give", ["advice", "mentor"]],
  ["an intro to the dean of engineering", "dream", ["intro"]],
  ["intro to the dean of engineering", "give", ["intro"]],
  ["help pricing my first course", "dream", ["help", "advice"]],
  ["price your first course with you", "give", ["help", "advice"]],
  ["a bandmate who plays keys", "dream", ["life", "collab"]],
  ["play keys in your band", "give", ["life", "collab"]],
  ["a stage for a student showcase", "dream", ["stage", "impact"]],
  ["a stage for a student showcase, spring", "give", ["stage", "impact"]],
  ["a customer in the boarding school world", "dream", ["customers"]],
  ["intro to five boarding school heads", "give", ["customers", "intro"]],
  ["raise a $2M seed by spring", "dream", ["investors"]],
  ["lead your seed round", "give", ["investors"]],
];

/**
 * The items in ring order.
 *
 * A seeded shuffle (seed 7, LCG 16807) interleaves dreams and gives and puts
 * every phrase in the same place on every load. Never reshuffle at runtime.
 */
export const HARP_ITEMS: HarpItem[] = (() => {
  const items: HarpItem[] = RAW.map(([text, kind, cats], i) => ({
    key: `item-${String(i + 1).padStart(3, "0")}`,
    text,
    kind,
    cats: cats.length === 1 ? [cats[0], RELATED[cats[0]]] : [...cats],
  }));
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
})();

/** Items by key, for lookups from outside the ring's shuffled order. */
const BY_KEY = new Map(HARP_ITEMS.map((item, index) => [item.key, index]));

/** The ring index of an item, or -1. */
export const harpIndexOf = (key: string): number => BY_KEY.get(key) ?? -1;

/**
 * The other half of a pair.
 *
 * `RAW` is written in pairs, a dream then the give that answers it, and the
 * keys keep that order through the shuffle: item-001 answers item-002, and so
 * on. So a partner is the neighbour on the other side of the odd/even line.
 */
export function harpPartner(key: string): HarpItem | undefined {
  const n = Number(key.slice(5));
  if (!Number.isFinite(n) || n < 1) return undefined;
  const partner = `item-${String(n % 2 === 1 ? n + 1 : n - 1).padStart(3, "0")}`;
  const index = BY_KEY.get(partner);
  return index === undefined ? undefined : HARP_ITEMS[index];
}

/** An item by key. */
export function harpItem(key: string): HarpItem | undefined {
  const index = BY_KEY.get(key);
  return index === undefined ? undefined : HARP_ITEMS[index];
}
