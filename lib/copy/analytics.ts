/**
 * The organizer's Analytics page. Each section answers one question and opens
 * with a sentence that says what the numbers mean, so the page reads as a
 * report an organizer can paste to their team, board or sponsors.
 */

const n = (value: number): string => value.toLocaleString("en-US");
const pct = (part: number, whole: number): string =>
  whole > 0 ? `${Math.round((part / whole) * 100)}%` : "0%";
const plural = (count: number, one: string, many: string): string =>
  `${n(count)} ${count === 1 ? one : many}`;

export const analytics = {
  title: "Analytics",
  subtitle: "What happened in this room, ready to share.",
  actions: {
    copy: "Copy summary",
    copied: "Summary copied",
    print: "Save as PDF",
  },
  headline: {
    eyebrow: "The story so far",
    sentence: (s: {
      event: string;
      joined: number;
      dreams: number;
      gives: number;
      introduced: number;
      bothAccepted: number;
      topWant: string | null;
      topOffer: string | null;
    }): string => {
      const parts = [
        `${plural(s.joined, "person", "people")} joined ${s.event} and shared ${plural(s.dreams, "Dream", "Dreams")} and ${plural(s.gives, "Give", "Gives")}.`,
      ];
      if (s.introduced > 0)
        parts.push(
          `Dream introduced ${n(s.introduced)} of them to someone who can help, and ${plural(s.bothAccepted, "introduction was", "introductions were")} accepted by both people.`,
        );
      else parts.push("No one has been introduced yet.");
      if (s.topWant && s.topOffer)
        parts.push(
          s.topWant === s.topOffer
            ? `“${s.topWant}” is both the most common Dream and the most common Give.`
            : `The most common Dream is “${s.topWant}” and the most common Give is “${s.topOffer}”.`,
        );
      return parts.join(" ");
    },
    stats: {
      joined: { label: "Joined", hint: "people in the room" },
      introduced: {
        label: "Introduced",
        hint: "people with at least one introduction",
      },
      connected: {
        label: "Said yes",
        hint: "people in an introduction someone accepted",
      },
      rate: {
        label: "Acceptance rate",
        hint: "introductions accepted, of those answered",
      },
    },
    rateNone: "No answers yet",
  },
  funnel: {
    eyebrow: "Question 1 of 4",
    title: "Are people getting introduced?",
    steps: {
      joined: "Joined",
      shared: "Shared Dreams and Gives",
      introduced: "Got an introduction",
      connected: "Said yes to one",
    },
    ofJoined: "of everyone who joined",
    insight: (gap: { from: string; to: string; people: number } | null) =>
      gap && gap.people > 0
        ? `The biggest drop is from “${gap.from.toLowerCase()}” to “${gap.to.toLowerCase()}”: ${plural(gap.people, "person hasn't", "people haven't")} taken that step yet.`
        : "Everyone who joined has taken every step so far.",
    waitingTitle: "Waiting for a first introduction",
    waitingBody: (count: number) =>
      count === 0
        ? "Everyone who finished joining more than three days ago has an introduction."
        : `${plural(count, "person", "people")} finished joining more than three days ago and haven't been introduced to anyone.`,
    waitingCta: "Review suggestions",
    more: (count: number) => `and ${n(count)} more`,
  },
  balance: {
    eyebrow: "Question 2 of 4",
    title: "What does the room want, and what can it give?",
    wanted: "Dreams",
    offered: "Gives",
    wantedHint: "what people want",
    offeredHint: "what people offer",
    insight: (
      short: { category: string; dreams: number; gives: number } | null,
      surplus: { category: string; dreams: number; gives: number } | null,
    ) => {
      const parts: string[] = [];
      if (short)
        parts.push(
          `${short.category} has the biggest gap: ${n(short.dreams)} people want it and ${n(short.gives)} offer it. Inviting a few more people who can help with that would close it.`,
        );
      if (surplus)
        parts.push(
          `${surplus.category} has more offers than asks (${n(surplus.gives)} to ${n(surplus.dreams)}), so those dream makers are ready for more.`,
        );
      return parts.length > 0
        ? parts.join(" ")
        : "What people want and what they offer are evenly matched.";
    },
    tooltip: (dreams: number, gives: number) =>
      `${n(dreams)} Dreams, ${n(gives)} Gives`,
    tableCaption: "Dreams and Gives by category",
  },
  asks: {
    eyebrow: "Question 3 of 4",
    title: "What are people working toward?",
    insight: (top: { category: string; count: number } | null) =>
      top
        ? `“${top.category}” is the most common Dream in the room, shared ${plural(top.count, "time", "times")}. These are real asks, in people's own words.`
        : "No Dreams shared yet.",
    count: (count: number) => plural(count, "Dream", "Dreams"),
  },
  activity: {
    eyebrow: "Question 4 of 4",
    title: "Is the room still active?",
    introductions: "Introductions",
    accepted: "Accepted",
    insight: (current: number, previous: number, days: number) => {
      if (current === 0 && previous === 0)
        return `No introductions in the last ${days * 2} days. A new matching round would get the room moving again.`;
      if (previous === 0)
        return `${plural(current, "introduction", "introductions")} in the last ${days} days.`;
      const change = Math.round(((current - previous) / previous) * 100);
      const trend =
        change > 0
          ? `up ${change}%`
          : change < 0
            ? `down ${Math.abs(change)}%`
            : "level";
      return `${plural(current, "introduction", "introductions")} in the last ${days} days, ${trend} on the ${days} days before.`;
    },
    perDay: "per day",
    perWeek: "per week",
    weekOf: "Week of",
    empty: "No introductions yet.",
    tableCaption: "Introductions over time",
  },
  people: {
    eyebrow: "Who made it happen",
    helpersTitle: "Most helpful dream makers",
    helpersHint: "Introductions from their Gives that someone accepted.",
    helpersEmpty: "No accepted introductions yet, so no one to thank.",
    thank: "Worth a thank you",
  },
  compare: {
    eyebrow: "Across your rooms",
    title: "How this room compares",
    metric: "Said yes per 100 people",
    hint: "Introductions someone accepted, per 100 people who joined.",
    thisRoom: "This room",
    people: (count: number) => plural(count, "person", "people"),
  },
  showTable: "Show as a table",
  hideTable: "Hide table",
  summaryText: (s: {
    event: string;
    sentence: string;
    joined: number;
    introduced: number;
    connected: number;
    rate: string;
  }) =>
    [
      `${s.event}: results`,
      "",
      s.sentence,
      "",
      `Joined: ${n(s.joined)}`,
      `Introduced: ${n(s.introduced)} (${pct(s.introduced, s.joined)})`,
      `Said yes: ${n(s.connected)} (${pct(s.connected, s.joined)})`,
      `Acceptance rate: ${s.rate}`,
    ].join("\n"),
  pct,
};
