"use client";

/**
 * The pagination row shared by every organizer table.
 *
 * Page and page size live in the URL so refresh and the back button behave,
 * which is why this takes handlers rather than owning the state.
 */

import { ChevronLeft, ChevronRight } from "lucide-react";

export const PAGE_SIZES = [10, 25, 50];

export function TablePagination({
  page,
  pageSize,
  total,
  noun,
  onPage,
  onPageSize,
}: {
  page: number;
  pageSize: number;
  total: number;
  /** Plural, lowercase: "attendees", "dreams". */
  noun: string;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
}): React.ReactElement {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-2">
      <label className="relative flex items-center gap-2 text-[13px] text-muted-foreground">
        <span className="sr-only">Rows per page</span>
        <select
          value={pageSize}
          onChange={(e) => onPageSize(Number(e.target.value))}
          className="rounded-sm border border-border bg-surface px-2 py-1 text-[13px] text-foreground focus:border-primary focus:outline-none"
        >
          {PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
        per page
      </label>

      <p className="text-[13px] text-muted-foreground">
        {total <= pageSize
          ? `Showing ${total} ${noun}`
          : `Showing ${first} to ${last} of ${total} ${noun}`}
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          className="inline-flex items-center gap-1 rounded-sm border border-border px-2.5 py-1.5 text-[13px] font-medium text-foreground transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <ChevronLeft size={14} />
          Previous
        </button>
        <button
          type="button"
          onClick={() => onPage(page + 1)}
          disabled={page >= pages}
          className="inline-flex items-center gap-1 rounded-sm border border-border px-2.5 py-1.5 text-[13px] font-medium text-foreground transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
        >
          Next
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}
