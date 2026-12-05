"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FlaskConical, LayoutDashboard, Smartphone } from "lucide-react";
import { HtLogo } from "@/components/shared/brand";
import { ErrorNote } from "@/components/shared/common";
import { ScreenSkeleton } from "@/components/ui/skeleton";
import { useBoot } from "@/lib/state/stores";
import { cn } from "@/lib/utils";

/** Wide layout for the prototype's operator tools (Captain Console, Simulation Panel). No traveller sign-in needed. */
export function OpsShell({ children }: { children: React.ReactNode }) {
  const { ready, error } = useBoot();
  const path = usePathname();
  const links = [
    { href: "/captain", label: "Captain Console", icon: LayoutDashboard },
    { href: "/demo", label: "Simulation Panel", icon: FlaskConical },
  ];
  return (
    // Captain Console always uses its own dark, blue-black theme (see .ops-theme in globals.css), whatever the traveller chose.
    <div className="dark ops-theme ops-grid min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-teal/25 bg-ink/95 text-white backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <HtLogo className="h-9" />
            <div className="border-l border-white/15 pl-3 leading-tight">
              <p className="font-heading text-base font-semibold">Ops Console</p>
              <p className="text-[11px] text-teal">Prototype tools · simulates the human side</p>
            </div>
          </div>
          <nav className="flex flex-1 flex-wrap items-center gap-1" aria-label="Ops navigation">
            {links.map((l) => (
              <Link key={l.href} href={l.href} aria-current={path === l.href ? "page" : undefined} className={cn("flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold", path === l.href ? "bg-teal/15 text-teal ring-1 ring-inset ring-teal/30" : "text-white/65 hover:bg-white/10 hover:text-white")}>
                <l.icon className="size-4" aria-hidden /> {l.label}
              </Link>
            ))}
          </nav>
          {/* The one lime element in the console: jumping into the traveller product is its single brand action */}
          <Link href="/" target="_blank" className="flex items-center gap-2 rounded-lg bg-lime px-3 py-2 text-sm font-semibold text-ink transition hover:bg-lime-bright">
            <Smartphone className="size-4" aria-hidden /> Open traveller app
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-5">
        {error ? <ErrorNote message={`Could not load the trip data: ${error}. Please reload.`} /> : !ready ? <ScreenSkeleton /> : children}
      </main>
    </div>
  );
}
