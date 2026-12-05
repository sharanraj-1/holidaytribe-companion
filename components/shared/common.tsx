"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, type LucideIcon } from "lucide-react";
import { cn, initials } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function Avatar({ name, size = 48, className, tone = "dark" }: { name: string; size?: number; className?: string; tone?: "dark" | "gold" }) {
  return (
    <div
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-heading font-semibold text-white ring-2 ring-card",
        tone === "dark" ? "bg-gradient-to-br from-zinc-600 to-zinc-900" : "bg-gradient-to-br from-gold-300 to-gold-500 text-ink",
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials(name)}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  back = "/",
  right,
}: {
  title: string;
  subtitle?: string;
  back?: string | false;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 px-4 pb-2 pt-4">
      {back !== false && (
        <Button asChild variant="ghost" size="icon" className="-ml-2 mt-0.5 shrink-0">
          <Link href={back} aria-label="Back">
            <ArrowLeft className="size-5" />
          </Link>
        </Button>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="font-heading text-2xl font-semibold leading-tight text-primary">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center rounded-2xl border border-dashed border-border bg-card/60 px-6 py-10 text-center", className)}>
      <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-secondary text-teal-ink">
        <Icon className="size-6" aria-hidden />
      </div>
      <p className="font-heading text-lg font-semibold text-primary">{title}</p>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorNote({ message, className }: { message: string; className?: string }) {
  return (
    <div role="alert" className={cn("rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-4 py-3 text-sm text-red-800 dark:text-red-200", className)}>
      {message}
    </div>
  );
}

export function Section({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("px-4", className)}>
      <div className="mb-2 flex items-end justify-between">
        <h2 className="font-heading text-lg font-semibold text-primary">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Re-renders every `ms` (default 1s) so countdowns stay live. Returns the current epoch ms. */
export function useTicker(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}
