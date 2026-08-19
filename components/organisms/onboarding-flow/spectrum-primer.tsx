import { Lightbulb, Target, X } from "lucide-react";

interface SpectrumPrimerProps {
  type: "dream" | "give";
  lowExample: string;
  highExample: string;
  descriptor?: string;
}

export function SpectrumPrimer({
  type,
  lowExample,
  highExample,
  descriptor,
}: SpectrumPrimerProps): React.ReactElement {
  const label = type === "dream" ? "Dream" : "Give";

  return (
    <div className="bg-surface-2 border border-primary/10 rounded-md p-5">
      <div className="flex items-center gap-2 mb-1">
        <Target size={13} className="text-primary/70" />
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          {label} Quality Bar
        </p>
      </div>
      <p className="text-[11px] text-muted-foreground/60 mb-4">
        Aim for the right side of this spectrum.
      </p>

      <div className="space-y-2">
        {/* Low example */}
        <div className="bg-danger-bg border border-danger-bd rounded-xl px-4 py-3">
          <div className="flex items-center gap-1.5 mb-1.5">
            <X size={11} className="text-danger-fg" />
            <p className="text-[10px] font-bold uppercase tracking-widest text-danger-fg">
              Too vague
            </p>
          </div>
          <p className="text-sm text-foreground/70 leading-snug italic">
            &ldquo;{lowExample}&rdquo;
          </p>
        </div>

        {/* Arrow */}
        <div className="flex justify-center">
          <div className="w-px h-4 bg-border" />
        </div>

        {/* High example */}
        <div className="bg-primary/[0.04] border border-primary/20 rounded-xl px-4 py-3">
          <div className="flex items-center gap-1.5 mb-1.5">
            <Target size={11} className="text-primary" />
            <p className="text-[10px] font-bold uppercase tracking-widest text-primary">
              This is the goal
            </p>
          </div>
          <p className="text-sm text-foreground leading-snug">
            &ldquo;{highExample}&rdquo;
          </p>
        </div>
      </div>

      {/* Descriptor */}
      {descriptor && (
        <div className="flex items-start gap-1.5 mt-3">
          <Lightbulb size={11} className="text-warning-fg shrink-0 mt-0.5" />
          <p className="text-[11px] text-muted-foreground/70 leading-relaxed italic">
            {descriptor}
          </p>
        </div>
      )}
    </div>
  );
}
