import { SEVERITY } from "@/lib/logic/severity";
import type { Severity } from "@/lib/types";
import { cn } from "@/lib/utils";

const DOT: Record<Severity, string> = { 1: "bg-sev-1", 2: "bg-sev-2", 3: "bg-sev-3", 4: "bg-sev-4" };

export function SeverityBadge({ severity, className, long = false }: { severity: Severity; className?: string; long?: boolean }) {
  const s = SEVERITY[severity];
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold", s.soft, s.text, className)}
      aria-label={`Severity ${severity}`}
    >
      <span className={cn("size-2 rounded-full", DOT[severity])} aria-hidden />
      {long ? s.label : s.short}
    </span>
  );
}
