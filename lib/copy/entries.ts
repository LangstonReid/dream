/** copy-ok
 * Dreams and Gives pages for organizers. Source: the client's design,
 * entries page and word map.
 */
export const entries = {
  dream: {
    title: "Dreams",
    singular: "Dream",
    subtitle: "What this room is asking for",
    noun: "dreams",
  },
  give: {
    title: "Gives",
    singular: "Give",
    subtitle: "What this room can offer",
    noun: "gives",
  },
  totals: {
    total: "Total {noun}",
    matched: "Matched",
    unique_terms: "Unique terms",
  },
  search: "Search {noun}",
  filters: {
    category_label: "Category",
    all_categories: "All categories",
    status_label: "Status",
    all: "All",
    matched: "Matched",
    unmatched: "Unmatched",
    sort_label: "Sort",
    newest: "Newest first",
    oldest: "Oldest first",
    remove: "Remove filter",
    clear: "Clear filters",
  },
  columns: {
    category: "Category",
    terms: "Terms",
    shared: "Shared",
    status: "Status",
  },
  states: {
    load_error: "Could not load {noun}.",
    try_again: "Try again",
    no_match: "No {noun} match these filters.",
    none: "No {noun} shared yet.",
  },
  pagination_noun: "{noun}",
  word_map: {
    load_error: "Could not load themes.",
    retry: "Retry",
    all: "All",
    empty: "No terms in this category yet",
    tooltip_counts: "{count} {noun} · {matched} matched",
    tooltip_top: "Mostly {categories}",
  },
} as const;
