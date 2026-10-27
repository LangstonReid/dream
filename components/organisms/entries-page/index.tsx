"use client";

/**
 * Dreams and Gives.
 *
 * One component with a `kind` prop rather than two files, because the two
 * pages are the same page with the sides swapped and they had already drifted
 * apart once.
 *
 * Rows and terms are worked out here from the event's own dreams, gives and
 * matches, so the page needs no endpoint of its own.
 */

import { format } from "date-fns";
import { ChevronDown, Search } from "lucide-react";
import {
  notFound,
  useParams,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button";
import {
  PAGE_SIZES,
  TablePagination,
} from "@/components/molecules/table-pagination";
import { OrganizerEventHeader } from "@/components/organisms/organizer-event-header/organizer-event-header";
import { WordMap } from "@/components/organisms/word-map";
import { fill } from "@/lib/copy/account";
import { entries as copy } from "@/lib/copy/entries";
import { useAttendees } from "@/lib/hooks/use-attendees";
import { useDreamsByEvent } from "@/lib/hooks/use-dreams";
import { useEvent } from "@/lib/hooks/use-events";
import { useGivesByEvent } from "@/lib/hooks/use-gives";
import { useMatchesByEvent } from "@/lib/hooks/use-matches";
import { AppearanceProvider } from "@/lib/organizer/appearance";
import { entryViews } from "@/lib/organizer/attendee-rows";
import { buildTerms } from "@/lib/organizer/terms";
import {
  categoryLabel,
  ORGANIZER_CATEGORIES,
  roleDotClass,
  roleLabel,
} from "@/lib/organizer/vocabulary";

export type EntryKind = "dream" | "give";

interface Row {
  id: string;
  description: string;
  category: string;
  tags: string[];
  matched: boolean;
  matchId: string | null;
  personId: string;
  personName: string;
  personPhoto: string | null;
  createdAt: string;
}

const ROLE = { dream: "catcher", give: "maker" } as const;

function EntriesPageInner({ kind }: { kind: EntryKind }): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const text = copy[kind];
  const role = ROLE[kind];

  const { data: event, isLoading, isError } = useEvent(id);
  const { data: attendees } = useAttendees(id);
  const dreamsQuery = useDreamsByEvent(id);
  const givesQuery = useGivesByEvent(id);
  const { data: matches = [] } = useMatchesByEvent(id);
  const entriesQuery = kind === "dream" ? dreamsQuery : givesQuery;
  const [expanded, setExpanded] = useState<string | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  const people = useMemo(
    () => new Map((attendees ?? []).map((person) => [person.id, person])),
    [attendees],
  );

  const rows = useMemo<Row[]>(() => {
    const list = entriesQuery.data ?? [];
    const views = entryViews(
      list,
      matches,
      kind === "dream" ? "dreamId" : "giveId",
    );
    const byId = new Map(views.map((view) => [view.id, view]));
    return list.flatMap((entry) => {
      const person = entry.attendeeId ? people.get(entry.attendeeId) : null;
      const view = byId.get(entry.id);
      if (!person || !view) return [];
      return [
        {
          id: entry.id,
          description: entry.description,
          category: entry.category ?? "",
          tags: entry.tags,
          matched: view.matchId !== null,
          matchId: view.matchId,
          personId: person.id,
          personName: person.name,
          personPhoto: person.photoUrl,
          createdAt: entry.createdAt,
        },
      ];
    });
  }, [entriesQuery.data, matches, people, kind]);

  const term = searchParams.get("term") ?? "";
  const query = searchParams.get("q") ?? "";
  const category = searchParams.get("category") ?? "";
  const statusFilter = searchParams.get("status") ?? "all";
  const sort = searchParams.get("sort") ?? "newest";
  const sizeParam = Number(searchParams.get("size"));
  const pageSize = PAGE_SIZES.includes(sizeParam) ? sizeParam : PAGE_SIZES[0];

  const setParam = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === "") next.delete(key);
        else next.set(key, value);
      }
      if (!("page" in patch)) next.delete("page");
      router.replace(`?${next.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  const [search, setSearch] = useState(query);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (search !== query) setParam({ q: search || null });
    }, 200);
    return () => clearTimeout(timer);
  }, [search, query, setParam]);

  /*
    Terms narrow to the selected category, but the rail does not: it has to
    keep offering every other category as somewhere to go next.
  */
  const termsData = useMemo(
    () =>
      buildTerms(
        rows.map((row) => ({
          id: row.id,
          tags: row.tags,
          category: row.category,
          matched: row.matched,
        })),
        { category: category || null },
      ),
    [rows, category],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    /*
      A term is a normalized chip, so matching it against the sentence would
      miss "intros" tagged on a dream that never says the word. The terms
      already know which submissions carry it.
    */
    const termIds = term
      ? new Set(
          termsData.terms.find((t) => t.term === term)?.submissionIds ?? [],
        )
      : null;

    const list = rows.filter((row) => {
      if (category && row.category !== category) return false;
      if (statusFilter === "matched" && !row.matched) return false;
      if (statusFilter === "unmatched" && row.matched) return false;
      if (termIds && !termIds.has(row.id)) return false;
      if (needle && !row.description.toLowerCase().includes(needle))
        return false;
      return true;
    });
    return list.sort((a, b) =>
      sort === "oldest"
        ? Date.parse(a.createdAt) - Date.parse(b.createdAt)
        : Date.parse(b.createdAt) - Date.parse(a.createdAt),
    );
  }, [rows, query, category, statusFilter, term, sort, termsData]);

  const lastPage = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(
    Math.max(1, Number(searchParams.get("page")) || 1),
    lastPage,
  );
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);
  const loading = entriesQuery.isLoading;
  const loadError = entriesQuery.isError;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="h-16 border-b border-border bg-surface" />
        <div className="mx-auto max-w-[1440px] p-8">
          <div className="h-[560px] rounded-lg border border-border bg-surface motion-safe:animate-pulse" />
        </div>
      </div>
    );
  }
  if (isError || !event) notFound();

  const activeChips = [
    category && { key: "category", label: categoryLabel(category) },
    statusFilter !== "all" && {
      key: "status",
      label:
        statusFilter === "matched"
          ? copy.filters.matched
          : copy.filters.unmatched,
    },
    term && { key: "term", label: term },
    query && { key: "q", label: `"${query}"` },
  ].filter(Boolean) as Array<{ key: string; label: string }>;

  const selectClass =
    "rounded-sm border border-border bg-surface px-2.5 py-1.5 text-[13px] text-foreground focus:border-primary focus:outline-none";

  return (
    <div className="min-h-screen bg-background">
      <OrganizerEventHeader
        eventId={id}
        eventName={event.name}
        status={event.status}
        activeTab={kind === "dream" ? "dreams" : "gives"}
      />

      <main className="mx-auto max-w-[1440px] space-y-2.5 p-4 sm:p-6 lg:px-8 lg:py-5">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-surface px-5 py-2.5">
          <div>
            <h1 className="text-[20px] font-bold text-heading">{text.title}</h1>
            <p className="text-[13px] text-muted-foreground">{text.subtitle}</p>
          </div>
          <dl className="flex items-center gap-6">
            {[
              [fill(copy.totals.total, { noun: text.noun }), rows.length],
              [copy.totals.matched, rows.filter((row) => row.matched).length],
              [copy.totals.unique_terms, termsData.uniqueTerms],
            ].map(([label, value]) => (
              <div key={String(label)} className="text-right">
                <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-text-faint">
                  {label}
                </dt>
                <dd className="text-[18px] font-bold tabular-nums text-foreground">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <WordMap
          side={kind}
          data={loading ? null : termsData}
          loading={loading}
          error={loadError}
          onRetry={() => void entriesQuery.refetch()}
          selectedTerm={term || null}
          onSelectTerm={(next) => {
            setParam({ term: next });
            // Bring the table into view without moving the whole page.
            tableRef.current?.scrollIntoView({
              block: "nearest",
              behavior: "smooth",
            });
          }}
          selectedCategory={category || null}
          onSelectCategory={(next) => setParam({ category: next })}
        />

        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-text-faint"
            />
            <span className="sr-only">
              {fill(copy.search, { noun: text.noun })}
            </span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={fill(copy.search, { noun: text.noun })}
              className="w-full rounded-sm border border-border bg-surface py-1.5 pl-9 pr-3 text-[13px] text-foreground placeholder:text-text-faint focus:border-primary focus:outline-none"
            />
          </label>

          <select
            aria-label={copy.filters.category_label}
            value={category}
            onChange={(e) => setParam({ category: e.target.value || null })}
            className={selectClass}
          >
            <option value="">{copy.filters.all_categories}</option>
            {ORGANIZER_CATEGORIES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <select
            aria-label={copy.filters.status_label}
            value={statusFilter}
            onChange={(e) => setParam({ status: e.target.value })}
            className={selectClass}
          >
            <option value="all">{copy.filters.all}</option>
            <option value="matched">{copy.filters.matched}</option>
            <option value="unmatched">{copy.filters.unmatched}</option>
          </select>

          <select
            aria-label={copy.filters.sort_label}
            value={sort}
            onChange={(e) => setParam({ sort: e.target.value })}
            className={selectClass}
          >
            <option value="newest">{copy.filters.newest}</option>
            <option value="oldest">{copy.filters.oldest}</option>
          </select>
        </div>

        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => {
                  setParam({
                    [chip.key]: chip.key === "status" ? "all" : null,
                  });
                  if (chip.key === "q") setSearch("");
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary-tint px-2.5 py-1 text-[12px] font-medium text-primary"
              >
                {chip.label}
                <span aria-hidden="true">&times;</span>
                <span className="sr-only">{copy.filters.remove}</span>
              </button>
            ))}
          </div>
        )}

        <div
          ref={tableRef}
          className="overflow-hidden rounded-lg border border-border bg-surface"
        >
          {/* Fixed percentage columns collide below their natural width, so
              the table scrolls sideways rather than overlapping itself. */}
          <div className="overflow-x-auto">
            <table className="w-full table-fixed border-collapse max-lg:min-w-[900px]">
              <thead className="bg-surface-2">
                <tr className="text-left text-[11px] font-bold uppercase tracking-[0.08em] text-text-faint">
                  <th className="w-[40%] px-4 py-2">{text.singular}</th>
                  <th className="w-[12%] px-3 py-2.5">
                    {copy.columns.category}
                  </th>
                  <th className="w-[18%] px-3 py-2.5">{copy.columns.terms}</th>
                  <th className="w-[15%] px-3 py-2.5">{roleLabel(role)}</th>
                  <th className="w-[8%] px-3 py-2.5">{copy.columns.shared}</th>
                  <th className="w-[7%] px-4 py-2.5">{copy.columns.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  [0, 1, 2, 3, 4].map((row) => (
                    <tr key={row}>
                      <td colSpan={6} className="px-4 py-3">
                        <div className="h-5 rounded bg-surface-3 motion-safe:animate-pulse" />
                      </td>
                    </tr>
                  ))
                ) : loadError ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center">
                      <p className="text-[13px] text-muted-foreground">
                        {fill(copy.states.load_error, { noun: text.noun })}
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void entriesQuery.refetch()}
                        className="mt-3"
                      >
                        {copy.states.try_again}
                      </Button>
                    </td>
                  </tr>
                ) : paged.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center">
                      <p className="text-[13px] text-muted-foreground">
                        {fill(
                          activeChips.length > 0
                            ? copy.states.no_match
                            : copy.states.none,
                          { noun: text.noun },
                        )}
                      </p>
                      {activeChips.length > 0 && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setParam({
                              category: null,
                              status: "all",
                              term: null,
                              q: null,
                            });
                            setSearch("");
                          }}
                          className="mt-3"
                        >
                          {copy.filters.clear}
                        </Button>
                      )}
                    </td>
                  </tr>
                ) : (
                  paged.map((row) => {
                    const isOpen = expanded === row.id;
                    return (
                      <tr
                        key={row.id}
                        className="align-top transition-colors hover:bg-hover"
                      >
                        <td className="px-4 py-2">
                          <button
                            type="button"
                            onClick={() => setExpanded(isOpen ? null : row.id)}
                            aria-expanded={isOpen}
                            className="flex w-full items-start gap-1.5 text-left"
                          >
                            <ChevronDown
                              size={14}
                              className={[
                                "mt-0.5 shrink-0 text-text-faint transition-transform",
                                isOpen ? "rotate-180" : "",
                              ].join(" ")}
                            />
                            <span
                              className={[
                                "text-[13px] leading-relaxed text-foreground",
                                isOpen ? "" : "line-clamp-2",
                              ].join(" ")}
                            >
                              {row.description}
                            </span>
                          </button>
                        </td>
                        <td className="px-3 py-2">
                          <span className="inline-flex rounded-full bg-surface-3 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {categoryLabel(row.category)}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap gap-1">
                            {row.tags.slice(0, 4).map((tag) => (
                              <span
                                key={tag}
                                className="rounded-full bg-surface-2 px-1.5 py-0.5 text-[11px] text-text-faint"
                              >
                                {tag}
                              </span>
                            ))}
                            {row.tags.length > 4 && (
                              <span
                                title={row.tags.slice(4).join(", ")}
                                className="rounded-full bg-surface-2 px-1.5 py-0.5 text-[11px] text-text-faint"
                              >
                                +{row.tags.length - 4}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          {/* The Attendees page owns the person drawer, with
                              its re-invite and remove actions. */}
                          <button
                            type="button"
                            onClick={() =>
                              router.push(
                                `/dashboard/events/${id}/members?manage=${row.personId}`,
                              )
                            }
                            className="flex min-w-0 items-center gap-1.5 text-left"
                          >
                            <Avatar
                              name={row.personName}
                              email=""
                              photoUrl={row.personPhoto}
                              size="sm"
                              className="h-6 w-6 shrink-0 text-[10px]"
                            />
                            <span className="flex min-w-0 items-center gap-1 truncate text-[12px] font-medium text-foreground">
                              <span
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${roleDotClass(role)}`}
                              />
                              {row.personName}
                            </span>
                          </button>
                        </td>
                        <td className="px-3 py-2 text-[12px] text-muted-foreground">
                          {format(new Date(row.createdAt), "MMM d")}
                        </td>
                        <td className="px-4 py-2">
                          {row.matched && row.matchId ? (
                            <button
                              type="button"
                              onClick={() =>
                                router.push(
                                  `/dashboard/events/${id}/matches?match=${row.matchId}`,
                                )
                              }
                              className="inline-flex rounded-full bg-success-bg px-2 py-0.5 text-[11px] font-semibold text-success-fg"
                            >
                              {copy.filters.matched}
                            </button>
                          ) : (
                            <span className="inline-flex rounded-full bg-surface-3 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                              {copy.filters.unmatched}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <TablePagination
            page={page}
            pageSize={pageSize}
            total={filtered.length}
            noun={text.noun}
            onPage={(next) => setParam({ page: String(next) })}
            onPageSize={(size) => setParam({ size: String(size), page: null })}
          />
        </div>
      </main>
    </div>
  );
}

export function EntriesPage({ kind }: { kind: EntryKind }): React.ReactElement {
  return (
    <AppearanceProvider>
      <EntriesPageInner kind={kind} />
    </AppearanceProvider>
  );
}
