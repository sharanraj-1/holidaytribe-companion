"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Banknote,
  BellRing,
  Camera,
  Compass,
  Gift,
  Wallet,
  ChevronRight,
  ClipboardCheck,
  Contact,
  FlaskConical,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  PencilLine,
  ShieldQuestion,
  Share2,
  Star,
  ThumbsUp,
} from "lucide-react";
import { Avatar, PageHeader } from "@/components/shared/common";
import { Card } from "@/components/ui/card";
import { useCases, useDayCards, useFeedbackList, useTrip, useTripClock } from "@/lib/data/hooks";
import { completedServices, pendingFeedback } from "@/lib/logic/trip";
import { useSession } from "@/lib/state/stores";

export default function MorePage() {
  const router = useRouter();
  const user = useSession((s) => s.user);
  const signOut = useSession((s) => s.signOut);
  const cards = useDayCards();
  const feedback = useFeedbackList();
  const clock = useTripClock();
  const trip = useTrip();
  const cases = useCases();

  const pending = cards && feedback && clock && trip ? pendingFeedback(completedServices(cards, trip, clock.now), feedback, 50).length : 0;
  const openCases = cases?.filter((c) => c.status !== "resolved" && c.status !== "closed").length ?? 0;

  const sections: { title: string; rows: { href: string; label: string; hint: string; icon: React.ComponentType<{ className?: string }>; badge?: string }[] }[] = [
    {
      title: "Your trip",
      rows: [
        { href: "/promise-lock", label: "Promise Lock", hint: "Everything you were sold", icon: Lock },
        { href: "/checklist", label: "Readiness checklist", hint: "Visa, flights, insurance and more", icon: ClipboardCheck },
        { href: "/brief", label: "Evening brief", hint: "Tomorrow's plan", icon: BellRing },
        { href: "/timeline", label: "Trip timeline", hint: "Every change, recorded", icon: History },
        { href: "/forex", label: "Forex and money", hint: "INR to IDR converter and money tips", icon: Banknote },
        { href: "/activities", label: "Things to do", hint: "Add-ons by area, arranged by your Captain", icon: Compass },
        { href: "/surprise", label: "Plan a surprise", hint: "Birthday, anniversary, proposal", icon: Gift },
        { href: "/memories", label: "Memories", hint: "Photos, videos and trip reels", icon: Camera },
        { href: "/splits", label: "Split expenses", hint: "Who paid, who owes, settle up", icon: Wallet },
        { href: "/quests", label: "Side quests", hint: "Extras picked for your trip type", icon: Compass },
      ],
    },
    {
      title: "Changes and feedback",
      rows: [
        { href: "/edit", label: "Edit booking", hint: "See the price before you agree", icon: PencilLine },
        { href: "/feedback", label: "Rate your services", hint: "One tap, same-day fixes", icon: ThumbsUp, badge: pending ? String(pending) : undefined },
        { href: "/review", label: "Thank your Captain", hint: "Verified review", icon: Star },
        { href: "/share", label: "Share and refer", hint: "Family link and friends", icon: Share2 },
      ],
    },
    {
      title: "Help",
      rows: [
        { href: "/case", label: "My cases", hint: "Open and resolved issues", icon: ShieldQuestion, badge: openCases ? String(openCases) : undefined },
        { href: "/contacts", label: "Captain and emergency contacts", hint: "Works offline", icon: Contact },
      ],
    },
    {
      title: "Prototype tools",
      rows: [
        { href: "/demo", label: "Simulation panel", hint: "Offline, inject cases, time-warp", icon: FlaskConical },
        { href: "/captain", label: "Captain Console", hint: "The human ops side. Open in a second tab", icon: LayoutDashboard },
      ],
    },
  ];

  return (
    <div className="pb-6">
      <PageHeader title="More" back={false} />
      <div className="space-y-5 px-4">
        <Card className="flex items-center gap-3 p-4">
          <Avatar name={user?.name ?? "Traveller"} size={48} />
          <div className="min-w-0">
            <p className="truncate font-semibold text-primary">{user?.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user?.contact} · Booking {trip?.booking_id}</p>
          </div>
        </Card>

        {sections.map((s) => (
          <section key={s.title}>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{s.title}</h2>
            <Card className="divide-y divide-border/70">
              {s.rows.map((r) => (
                <Link key={r.href} href={r.href} className="flex items-center gap-3 p-3.5 transition active:bg-secondary">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-teal-ink"><r.icon className="size-[18px]" aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-primary">{r.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{r.hint}</span>
                  </span>
                  {r.badge && <span className="rounded-full bg-sev-2 px-2 py-0.5 text-xs font-bold text-white">{r.badge}</span>}
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              ))}
            </Card>
          </section>
        ))}

        <button
          onClick={() => {
            signOut();
            router.replace("/login");
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-border bg-card py-3.5 text-sm font-semibold text-muted-foreground"
        >
          <LogOut className="size-4" aria-hidden /> Sign out
        </button>
      </div>
    </div>
  );
}
