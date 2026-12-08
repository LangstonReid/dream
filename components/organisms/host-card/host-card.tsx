import { Avatar } from "@/components/atoms/avatar";
import { home } from "@/lib/copy/home";
import type { HostCard as HostCardData } from "@/lib/services/host-card.service";

/**
 * Who is hosting this event, in the organizer's own words (SRS FR-PRO-1).
 * Dream-branded: the host appears as content, never as the page's brand.
 */
export function HostCard({ host }: { host: HostCardData }): React.ReactElement {
  const details: Array<{ label: string; value: string; href: string }> = [];
  if (host.contactEmail) {
    details.push({
      label: home.host.email,
      value: host.contactEmail,
      href: `mailto:${host.contactEmail}`,
    });
  }
  if (host.contactPhone) {
    details.push({
      label: home.host.phone,
      value: host.contactPhone,
      href: `tel:${host.contactPhone.replace(/[^+\d]/g, "")}`,
    });
  }
  if (host.website) {
    details.push({
      label: home.host.website,
      value: host.website.replace(/^https?:\/\//, "").replace(/\/$/, ""),
      href: host.website,
    });
  }

  return (
    <section
      aria-label={home.host.label}
      className="mb-6 flex gap-4 border border-border bg-surface p-5"
    >
      <Avatar name={host.displayName} photoUrl={host.photoUrl} size="xl" />
      <div className="min-w-0 flex-1">
        <p className="dream-label">{home.host.label}</p>
        <p className="font-display mt-1 truncate text-[22px] leading-tight text-foreground">
          {host.displayName}
        </p>
        {host.organizationName && (
          <p className="mt-0.5 text-[13px] text-text-dim">
            {host.organizationName}
          </p>
        )}
        {host.bio && (
          <p className="mt-3 text-[14px] leading-relaxed text-foreground">
            {host.bio}
          </p>
        )}
        {details.length > 0 && (
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
            {details.map((item) => (
              <div key={item.label} className="flex gap-1.5">
                <dt className="text-text-dim">{item.label}</dt>
                <dd>
                  <a
                    href={item.href}
                    className="text-primary underline-offset-2 hover:underline"
                    {...(item.href.startsWith("http")
                      ? { rel: "noopener noreferrer", target: "_blank" }
                      : {})}
                  >
                    {item.value}
                  </a>
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  );
}
