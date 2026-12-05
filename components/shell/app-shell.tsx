"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Camera, CalendarDays, FlaskConical, Home, MessageCircle, MoreHorizontal, Siren, Ticket } from "lucide-react";
import { HtLogo } from "@/components/shared/brand";
import { OfflineBanner } from "@/components/shared/offline-banner";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { ErrorNote } from "@/components/shared/common";
import { ScreenSkeleton } from "@/components/ui/skeleton";
import { SosSheet } from "@/components/support/sos-sheet";
import { useTrip, useTripClock } from "@/lib/data/hooks";
import { useBoot, useHydration, useSession } from "@/lib/state/stores";
import { cn } from "@/lib/utils";

/** Phone-width column centred on larger screens, so the desktop view still reads as a mobile app. */
export function PhoneFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-zinc-200 dark:bg-black md:flex md:justify-center">
      <div className="relative flex min-h-dvh w-full max-w-[480px] flex-col bg-background md:shadow-[0_0_60px_-15px_rgba(10,10,10,0.55)] md:dark:shadow-[0_0_60px_-15px_rgba(0,232,228,0.12)]">{children}</div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const sessionHydrated = useHydration((s) => s.session);
  const user = useSession((s) => s.user);
  const onboarded = useSession((s) => s.onboarded);
  const { ready, error } = useBoot();
  const [sosOpen, setSosOpen] = useState(false);
  const trip = useTrip();
  const pathname = usePathname();

  useEffect(() => {
    if (sessionHydrated && (!user || !onboarded)) router.replace("/login");
  }, [sessionHydrated, user, onboarded, router]);

  const loading = !sessionHydrated || !user || !onboarded || !ready;

  return (
    <PhoneFrame>
      {/* Always dark (brand identity), whichever theme the traveller picks */}
      <header className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b border-white/10 bg-ink-soft/95 px-4 pb-2.5 pt-safe text-white backdrop-blur">
        <Link href="/" className="flex min-w-0 items-center gap-3 pt-2.5" aria-label="Holiday Tribe home">
          <HtLogo priority className="h-9 shrink-0" />
          <span className="min-w-0 border-l border-white/15 pl-3 leading-tight">
            <span className="block truncate font-heading text-[14px] font-semibold">{trip?.title ?? "Holiday Tribe"}</span>
            <span className="block text-[11px] font-medium text-teal">Companion</span>
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-0.5 pt-2.5">
          <ThemeToggle />
          <Link href="/demo" aria-label="Demo and simulation panel" className="flex size-10 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white">
            <FlaskConical className="size-5" />
          </Link>
          <button
            onClick={() => setSosOpen(true)}
            className="relative ml-1 flex h-10 items-center gap-1.5 rounded-full bg-sev-1 px-4 text-sm font-bold text-white shadow-lift active:scale-95"
            aria-label="SOS: get help now"
          >
            <span className="absolute inset-0 animate-pulse-ring rounded-full bg-sev-1/40" aria-hidden />
            <Siren className="relative size-4" aria-hidden />
            <span className="relative">SOS</span>
          </button>
        </div>
      </header>

      <OfflineBanner />

      <main className="flex-1 pb-28">
        {error ? (
          <div className="p-4">
            <ErrorNote message={`We could not load your trip: ${error}. Please reload the page.`} />
          </div>
        ) : loading ? (
          <ScreenSkeleton />
        ) : (
          <div key={pathname} className="animate-page-in">{children}</div>
        )}
      </main>

      <BottomNav />
      <SosSheet open={sosOpen} onOpenChange={setSosOpen} />
    </PhoneFrame>
  );
}

function BottomNav() {
  const pathname = usePathname();
  const clock = useTripClock();
  const today = clock?.currentDay ?? 1;

  const tabs = [
    { href: "/", label: "Trip", icon: Home, match: (p: string) => p === "/" },
    { href: `/day/${today}`, label: clock?.phase === "during" ? "Today" : "Day 1", icon: CalendarDays, match: (p: string) => p.startsWith("/day") },
    { href: "/vouchers", label: "Vouchers", icon: Ticket, match: (p: string) => p.startsWith("/voucher") },
    { href: "/help", label: "Avni", icon: MessageCircle, match: (p: string) => p.startsWith("/help") || p.startsWith("/case") },
    { href: "/memories", label: "Memories", icon: Camera, match: (p: string) => p.startsWith("/memories") },
    { href: "/more", label: "More", icon: MoreHorizontal, match: (p: string) => ["/more", "/contacts", "/checklist", "/promise-lock", "/edit", "/feedback", "/brief", "/review", "/share", "/timeline", "/forex", "/activities", "/surprise", "/splits", "/quests"].some((r) => p.startsWith(r)) },
  ];

  return (
    <nav
      aria-label="Main"
      className="glass-nav fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[480px] pb-safe"
    >
      <ul className="grid grid-cols-6">
        {tabs.map((t) => {
          const active = t.match(pathname);
          return (
            <li key={t.label}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn("flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors", active ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                {/* Active tab icon is lime: the brand marks where you are. (Teal stays out of the nav so the two accents never compete.) */}
                <span className={cn("flex h-7 w-11 items-center justify-center rounded-full transition-all duration-200", active && "bg-ink text-lime shadow-sm dark:bg-lime/15 dark:shadow-none")}>
                  <t.icon className="size-5" aria-hidden />
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
