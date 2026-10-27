/**
 * Term extraction for the Dreams and Gives word maps.
 *
 * The map counts the key-term chips attached to each submission, not words in
 * the sentence. Tokenising sentences is what made "Has", "Our" and "You" read
 * as the loudest themes in the room; a chip is something a person actually
 * tagged, so counting chips is the whole fix.
 */

/** Ordinary English filler, kept only as a safety net against a junk chip. */
const ENGLISH_STOPWORDS = new Set([
  "a",
  "about",
  "after",
  "all",
  "also",
  "am",
  "an",
  "and",
  "any",
  "are",
  "as",
  "at",
  "be",
  "because",
  "been",
  "before",
  "being",
  "between",
  "both",
  "but",
  "by",
  "can",
  "could",
  "did",
  "do",
  "does",
  "doing",
  "done",
  "down",
  "each",
  "either",
  "else",
  "even",
  "ever",
  "every",
  "for",
  "from",
  "get",
  "gets",
  "getting",
  "had",
  "has",
  "have",
  "having",
  "he",
  "her",
  "hers",
  "him",
  "his",
  "how",
  "i",
  "if",
  "in",
  "into",
  "is",
  "it",
  "its",
  "just",
  "like",
  "me",
  "might",
  "more",
  "most",
  "much",
  "must",
  "my",
  "no",
  "nor",
  "not",
  "of",
  "off",
  "on",
  "once",
  "one",
  "only",
  "or",
  "other",
  "our",
  "ours",
  "out",
  "over",
  "own",
  "same",
  "she",
  "should",
  "so",
  "some",
  "such",
  "than",
  "that",
  "the",
  "their",
  "theirs",
  "them",
  "then",
  "there",
  "these",
  "they",
  "this",
  "those",
  "through",
  "to",
  "too",
  "two",
  "under",
  "until",
  "up",
  "us",
  "very",
  "was",
  "we",
  "were",
  "what",
  "when",
  "where",
  "which",
  "while",
  "who",
  "whom",
  "why",
  "will",
  "with",
  "would",
  "you",
  "your",
  "yours",
]);

/** Words that are true of almost every entry, so they separate nothing. */
const PRODUCT_STOPWORDS = new Set([
  "someone",
  "somebody",
  "something",
  "anyone",
  "people",
  "person",
  "want",
  "wants",
  "need",
  "needs",
  "looking",
  "look",
  "help",
  "first",
  "new",
  "really",
  "actually",
  "maybe",
  "thing",
  "things",
  "stuff",
  "lot",
  "bit",
  "time",
  "times",
  "able",
  "after",
  "before",
]);

/**
 * Spellings that mean the same thing.
 *
 * Kept by hand rather than inferred: "series a" and "seed" are both funding
 * words and deliberately stay apart, because an organizer reading the map
 * needs to tell a seed room from a Series A room.
 */
const ALIASES: Record<string, string> = {
  intro: "intro",
  intros: "intro",
  introduction: "intro",
  introductions: "intro",
  introduce: "intro",
  hire: "hiring",
  hires: "hiring",
  hiring: "hiring",
  recruiting: "hiring",
  recruitment: "hiring",
  advice: "advice",
  advise: "advice",
  advising: "advice",
  guidance: "advice",
  feedback: "feedback",
  review: "feedback",
  reviews: "feedback",
  critique: "feedback",
  intros_to: "intro",
  // Terms of art: the plural is the name, so the folder must not touch them.
  devtools: "devtools",
  ops: "ops",
  sales: "sales",
};

/**
 * Suffix folding for anything the alias map does not name.
 *
 * A dictionary lemmatiser would be better and is not worth a dependency for a
 * forty term map. Multi-word chips fold only their last word, so "medical
 * devices" becomes "medical device" and never loses its first half.
 */
function lemmaWord(word: string): string {
  if (word.length > 5 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  // Only a sibilant stem takes a whole "es". Stripping it blindly turned
  // "sales" into "sal" and "devices" into "devic".
  if (word.length > 4 && /(ss|ch|sh|x|z)es$/.test(word))
    return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss"))
    return word.slice(0, -1);
  return word;
}

/** Lowercase, collapse whitespace, strip punctuation, then alias or fold. */
export function normalizeTerm(raw: string): string | null {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return null;

  const aliased = ALIASES[cleaned];
  if (aliased) return aliased;

  const words = cleaned.split(" ");
  const last = words[words.length - 1];
  const folded = [...words.slice(0, -1), lemmaWord(last)].join(" ");

  const byAlias = ALIASES[folded];
  if (byAlias) return byAlias;

  // Single junk word slipping in as a chip.
  if (
    words.length === 1 &&
    (ENGLISH_STOPWORDS.has(folded) || PRODUCT_STOPWORDS.has(folded))
  ) {
    return null;
  }
  if (folded.length < 2) return null;
  return folded;
}

export interface TermSubmission {
  id: string;
  tags: string[];
  category: string;
  matched: boolean;
}

export interface Term {
  term: string;
  /** Submissions containing it, counted once each. */
  count: number;
  /** Of those, how many are in an active or completed match. */
  matched: number;
  /** 1 to 5. Drives type size in the map. */
  tier: number;
  categories: Record<string, number>;
  submissionIds: string[];
}

export interface TermsResult {
  total: number;
  matched: number;
  uniqueTerms: number;
  categories: Array<{ id: string; count: number }>;
  terms: Term[];
}

/** How many terms the map will ever show. */
export const TERM_CAP = 40;

/**
 * Tiers by quantile, so the map keeps contrast when every count is close.
 *
 * Under ten terms the quantiles collapse to nothing, so those fall back to a
 * straight linear spread between the smallest and largest count.
 */
function assignTiers(terms: Term[]): void {
  const n = terms.length;
  if (n === 0) return;

  if (n < 10) {
    // Not terms[0] and terms[n - 1]: under the unmet lens the order follows
    // count minus matched, so the ends are not the largest and smallest count.
    const counts = terms.map((t) => t.count);
    const max = Math.max(...counts);
    const min = Math.min(...counts);
    const span = Math.max(max - min, 1);
    for (const term of terms) {
      term.tier =
        max === min
          ? 5
          : Math.min(
              5,
              Math.max(1, Math.round(((term.count - min) / span) * 4) + 1),
            );
    }
    return;
  }

  // Top 10% tier 5, next 15% tier 4, next 25% tier 3, next 25% tier 2, rest 1.
  const cuts = [0.1, 0.25, 0.5, 0.75].map((f) => Math.ceil(n * f));
  terms.forEach((term, i) => {
    if (i < cuts[0]) term.tier = 5;
    else if (i < cuts[1]) term.tier = 4;
    else if (i < cuts[2]) term.tier = 3;
    else if (i < cuts[3]) term.tier = 2;
    else term.tier = 1;
  });
}

/**
 * Counts chips across submissions.
 *
 * @param submissions one entry per dream or give
 * @param lens `volume` sizes by count; `unmet` sizes by what is still unmatched
 */
export function buildTerms(
  submissions: TermSubmission[],
  {
    lens = "volume",
    category = null,
  }: { lens?: "volume" | "unmet"; category?: string | null } = {},
): TermsResult {
  const map = new Map<string, Term>();

  // Terms narrow to the selected category; the rail does not, because it has
  // to keep offering every other category as somewhere to go next.
  const counted = category
    ? submissions.filter((s) => s.category === category)
    : submissions;

  for (const submission of counted) {
    // Counted once per submission: the same chip twice on one dream is still
    // one person asking for it.
    const seen = new Set<string>();
    for (const raw of submission.tags) {
      const term = normalizeTerm(raw);
      if (!term || seen.has(term)) continue;
      seen.add(term);

      const existing = map.get(term) ?? {
        term,
        count: 0,
        matched: 0,
        tier: 1,
        categories: {} as Record<string, number>,
        submissionIds: [] as string[],
      };
      existing.count += 1;
      if (submission.matched) existing.matched += 1;
      existing.categories[submission.category] =
        (existing.categories[submission.category] ?? 0) + 1;
      existing.submissionIds.push(submission.id);
      map.set(term, existing);
    }
  }

  // Small events show everything; a big one needs a floor or the tail is noise.
  const minCount = counted.length >= 50 ? 2 : 1;
  const all = [...map.values()].filter((t) => t.count >= minCount);

  // Counted across the whole event, so the banner number does not move when
  // the organizer narrows the map to one category.
  const globalTerms = new Set<string>();
  for (const submission of submissions) {
    for (const raw of submission.tags) {
      const term = normalizeTerm(raw);
      if (term) globalTerms.add(term);
    }
  }

  const weight = (t: Term) =>
    lens === "unmet" ? t.count - t.matched : t.count;

  // Deterministic: count descending, then alphabetically, so the same data
  // always lays out the same way.
  const ranked = all
    .sort((a, b) => weight(b) - weight(a) || a.term.localeCompare(b.term))
    .slice(0, TERM_CAP);

  assignTiers(ranked);

  // Under the unmet lens, a term everyone has already been matched on drops to
  // the floor rather than disappearing.
  if (lens === "unmet") {
    for (const term of ranked) {
      if (term.count > 0 && term.matched >= term.count) term.tier = 1;
    }
  }

  const categoryCounts = new Map<string, number>();
  for (const submission of submissions) {
    categoryCounts.set(
      submission.category,
      (categoryCounts.get(submission.category) ?? 0) + 1,
    );
  }

  return {
    // Always the whole event. The banner and the rail's All row describe the
    // room, not the slice the organizer is currently looking through.
    total: submissions.length,
    matched: submissions.filter((s) => s.matched).length,
    uniqueTerms: globalTerms.size,
    categories: [...categoryCounts.entries()]
      .map(([id, count]) => ({ id, count }))
      .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id)),
    terms: ranked,
  };
}
