import { cn } from "@/lib/utils";

export function Progress({
  value,
  className,
  barClassName,
  label,
}: {
  value: number;
  className?: string;
  barClassName?: string;
  label?: string;
}) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v)}
      aria-label={label}
      className={cn("h-2.5 w-full overflow-hidden rounded-full bg-white/25", className)}
    >
      {/* Teal to lime: it starts calm and ends on brand energy. The hairline keeps the fill visible on a light track. */}
      <div className={cn("h-full rounded-full bg-gradient-to-r from-teal to-lime ring-1 ring-inset ring-black/10 transition-all duration-700 dark:ring-0", barClassName)} style={{ width: `${v}%` }} />
    </div>
  );
}
