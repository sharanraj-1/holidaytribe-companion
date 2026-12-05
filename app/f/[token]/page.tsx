"use client";

import { useEffect, useState } from "react";
import { Phone, ShieldAlert, Utensils, Car, BedDouble, Footprints, Plane, Sparkles, Eye } from "lucide-react";
import { HtLogo } from "@/components/shared/brand";
import { PhoneFrame } from "@/components/shell/app-shell";
import { ErrorNote } from "@/components/shared/common";
import { Avatar } from "@/components/shared/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateRange, formatDay, formatHm } from "@/lib/time/dates";
import { telHref } from "@/lib/utils";
import type { DayCard, DayItemType, EmergencyContact, Voucher } from "@/lib/types";

interface SharedTrip {
  trip: { title: string; destination: string; start_date: string; end_date: string; booking_id: string; traveller_names: string[] };
  captain?: { name: string; phone?: string; languages?: string[] };
  day_cards: DayCard[];
  vouchers: Omit<Voucher, "qr_data">[];
  emergency_contacts: EmergencyContact[];
  expires_at: string;
}

const ICON: Record<DayItemType, React.ComponentType<{ className?: string }>> = { flight: Plane, transfer: Car, activity: Footprints, meal: Utensils, hotel: BedDouble, free: Sparkles };

/** Read-only family view. No login, no edits, no SOS (PRD US-A6). */
export default function FamilyViewPage({ params }: { params: { token: string } }) {
  const [data, setData] = useState<SharedTrip | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/share/${params.token}`, { cache: "no-store" })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j?.error?.message ?? "This link could not be opened.");
        setData(j as SharedTrip);
      })
      .catch((e: Error) => setError(e.message));
  }, [params.token]);

  return (
    <PhoneFrame>
      <header className="hero-pattern px-5 pb-6 pt-safe text-white">
        <div className="flex items-center gap-3 pt-5">
          <HtLogo className="h-9" />
          <p className="border-l border-white/20 pl-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-teal">Family view</p>
        </div>
        <h1 className="mt-1 font-heading text-3xl font-semibold">{data?.trip.title ?? "Shared trip"}</h1>
        {data && <p className="mt-1 text-sm text-white/80">{data.trip.destination} · {formatDateRange(data.trip.start_date, data.trip.end_date)}</p>}
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs"><Eye className="size-3.5" aria-hidden /> Read-only. You cannot change or rate anything here.</p>
      </header>

      <main className="flex-1 space-y-4 p-4 pb-10">
        {error && <ErrorNote message={error} />}
        {!data && !error && <div className="space-y-3"><Skeleton className="h-28" /><Skeleton className="h-40" /></div>}
        {data && (
          <>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">Travelling</p>
              <p className="text-sm font-semibold text-primary">{data.trip.traveller_names.join(", ")}</p>
            </Card>

            {data.captain && (
              <Card className="flex items-center gap-3 p-4">
                <Avatar name={data.captain.name} size={52} tone="gold" />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-600">Trip Captain</p>
                  <p className="font-heading text-lg font-semibold text-primary">{data.captain.name}</p>
                </div>
                {data.captain.phone && <Button asChild size="sm"><a href={telHref(data.captain.phone)}><Phone /> Call</a></Button>}
              </Card>
            )}

            <section>
              <h2 className="mb-2 font-heading text-lg font-semibold text-primary">Day by day</h2>
              <div className="space-y-3">
                {data.day_cards.map((d) => (
                  <Card key={d.id} className="p-4">
                    <div className="flex items-center justify-between">
                      <Badge variant="info">Day {d.day_number}</Badge>
                      <span className="text-xs text-muted-foreground">{formatDay(d.date)}</span>
                    </div>
                    <p className="mt-2 font-heading text-base font-semibold text-primary">{d.title}</p>
                    <ul className="mt-2 space-y-1.5">
                      {d.items.map((i) => {
                        const Icon = ICON[i.type];
                        return (
                          <li key={i.id} className="flex items-start gap-2 text-sm">
                            <Icon className="mt-0.5 size-4 shrink-0 text-teal-ink" aria-hidden />
                            <span><span className="tabular mr-1.5 text-xs font-bold text-muted-foreground">{formatHm(i.time)}</span>{i.title}{i.driver_name ? ` · ${i.driver_name}` : ""}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </Card>
                ))}
              </div>
            </section>

            <section>
              <h2 className="mb-2 font-heading text-lg font-semibold text-primary">Vouchers</h2>
              <Card className="divide-y divide-border/70">
                {data.vouchers.map((v) => (
                  <div key={v.id} className="p-3.5">
                    <p className="text-sm font-semibold text-primary">{v.title}</p>
                    <p className="text-xs text-muted-foreground">{v.meta.supplier} · {v.status === "ready" ? "Ready" : "Pending"} · Ref {v.meta.reference}</p>
                  </div>
                ))}
              </Card>
            </section>

            <section>
              <h2 className="mb-2 flex items-center gap-2 font-heading text-lg font-semibold text-primary"><ShieldAlert className="size-5 text-sev-1" aria-hidden /> Emergency numbers</h2>
              <Card className="divide-y divide-border/70">
                {data.emergency_contacts.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-3 p-3.5">
                    <div className="min-w-0"><p className="truncate text-sm font-semibold text-primary">{c.label}</p><p className="text-xs text-muted-foreground">{c.phone}</p></div>
                    <Button asChild size="icon" variant="soft"><a href={telHref(c.phone)} aria-label={`Call ${c.label}`}><Phone /></a></Button>
                  </div>
                ))}
              </Card>
            </section>
            <p className="text-center text-xs text-muted-foreground">Link expires {new Date(data.expires_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}. Prototype: shows the originally seeded trip.</p>
          </>
        )}
      </main>
    </PhoneFrame>
  );
}
