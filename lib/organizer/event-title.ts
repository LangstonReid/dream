/**
 * The event's name as attendees see it in a header: the name, then the
 * organizer's optional sub-name after a middle dot ("Founders dinner · Autumn
 * table"). The editor's Sub-name field promises exactly this placement. A blank
 * sub-name leaves the name alone.
 */
export function eventTitle(name: string, subname?: string | null): string {
  const sub = subname?.trim();
  return sub ? `${name} · ${sub}` : name;
}
