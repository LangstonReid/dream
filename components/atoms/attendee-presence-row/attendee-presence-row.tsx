import { Users } from "lucide-react";
import { Avatar } from "@/components/atoms/avatar";

interface AttendeePresenceRowProps {
  attendees: { name: string; photoUrl: string | null }[];
  totalCount: number;
  maxVisible?: number;
}

export function AttendeePresenceRow({
  attendees,
  totalCount,
  maxVisible = 15,
}: AttendeePresenceRowProps): React.ReactElement {
  const visible = attendees.slice(0, maxVisible);
  const overflow = totalCount - maxVisible;

  return (
    <div className="bg-white border border-border/60 rounded-2xl px-5 py-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <Users size={13} className="text-muted-foreground/60" />
          <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            Attendees
          </p>
        </div>
        {totalCount > 0 && (
          <p className="text-[11px] text-muted-foreground/60">
            {totalCount + 1} joined
          </p>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="text-xs text-muted-foreground/50">
          No other attendees yet.
        </p>
      ) : (
        <div className="flex items-center">
          {visible.map((a, i) => (
            <div
              key={i}
              className={`shrink-0 ring-2 ring-white rounded-full ${i > 0 ? "-ml-2" : ""}`}
            >
              <Avatar
                name={a.name}
                photoUrl={a.photoUrl}
                size="sm"
              />
            </div>
          ))}
          {overflow > 0 && (
            <div className="shrink-0 -ml-2 ring-2 ring-white rounded-full bg-primary/15 text-primary text-[11px] font-bold w-7 h-7 flex items-center justify-center">
              +{overflow}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
