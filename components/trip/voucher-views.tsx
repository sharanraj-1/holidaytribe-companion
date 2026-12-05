"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Hourglass,
  MapPin,
  Phone,
  ShieldCheck,
  Ticket,
  TriangleAlert,
  XCircle,
  CloudDownload,
  Plane,
  BedDouble,
  Car,
  FileBadge,
  Umbrella,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState, ErrorNote, PageHeader } from "@/components/shared/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { openCase } from "@/lib/data/actions";
import { useTrip, useVoucher, useVoucherFile, useVoucherFileIds, useVouchers } from "@/lib/data/hooks";
import { downloadTripPack } from "@/lib/offline/tripPack";
import { useIsOnline } from "@/lib/state/stores";
import { telHref, errorMessage } from "@/lib/utils";
import type { Voucher, VoucherType } from "@/lib/types";

const TYPE_ICON: Record<VoucherType, React.ComponentType<{ className?: string }>> = {
  ticket: Plane,
  voucher: BedDouble,
  transfer: Car,
  visa: FileBadge,
  insurance: Umbrella,
  other: Ticket,
};

function StatusBadge({ v }: { v: Voucher }) {
  if (v.status === "ready") return <Badge variant="success"><CheckCircle2 className="size-3" />Ready</Badge>;
  if (v.status === "pending") return <Badge variant="warning"><Hourglass className="size-3" />Pending</Badge>;
  if (v.status === "cancelled") return <Badge variant="muted"><XCircle className="size-3" />Cancelled</Badge>;
  return <Badge variant="danger">Expired</Badge>;
}

// ---------------------------------------------------------------- list
export function VoucherList() {
  const vouchers = useVouchers();
  const fileIds = useVoucherFileIds();
  const trip = useTrip();

  if (!vouchers || !trip) return <div className="space-y-3 p-4"><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>;

  const pending = vouchers.filter((v) => v.status === "pending").length;
  const groups = new Map<string, Voucher[]>();
  for (const v of vouchers) {
    const key = v.day_number ? `Day ${v.day_number}` : "Whole trip";
    groups.set(key, [...(groups.get(key) ?? []), v]);
  }

  return (
    <div className="pb-6">
      <PageHeader title="Vouchers" subtitle={`${vouchers.filter((v) => v.status === "ready").length} ready${pending ? `, ${pending} pending` : ""}. Saved vouchers open with no signal.`} back="/" />
      <div className="space-y-5 px-4">
        {pending > 0 && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-4 text-sm text-amber-950 dark:text-amber-100">
            <Hourglass className="mt-0.5 size-5 shrink-0" aria-hidden />
            <p><strong>{pending} voucher is still being issued.</strong> Captain Aastha is chasing the supplier. It will appear here before you travel.</p>
          </div>
        )}
        {vouchers.length === 0 ? (
          <EmptyState icon={Ticket} title="No vouchers yet" body="Vouchers appear here as soon as suppliers issue them." />
        ) : (
          Array.from(groups.entries()).map(([group, rows]) => (
            <section key={group}>
              <h2 className="mb-2 font-heading text-base font-semibold text-primary">{group}</h2>
              <ul className="space-y-2">
                {rows.map((v) => {
                  const Icon = TYPE_ICON[v.type];
                  return (
                    <li key={v.id}>
                      <Link href={`/voucher/${v.id}`} className="block">
                        <Card className="flex items-center gap-3 p-3.5 transition active:scale-[0.99]">
                          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-gold-700">
                            <Icon className="size-5" aria-hidden />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className={`truncate text-sm font-semibold ${v.status === "cancelled" ? "text-muted-foreground line-through" : "text-primary"}`}>{v.title}</p>
                            <p className="truncate text-xs text-muted-foreground">{v.meta.supplier}{v.meta.time ? ` · ${v.meta.time}` : ""}</p>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              <StatusBadge v={v} />
                              {v.status === "ready" && (
                                fileIds?.has(v.id) ? <Badge variant="info"><CheckCircle2 className="size-3" />Saved offline</Badge> : <Badge variant="muted"><CloudDownload className="size-3" />Not saved yet</Badge>
                              )}
                              {v.meta.version > 1 && <Badge variant="gold">Updated v{v.meta.version}</Badge>}
                            </div>
                          </div>
                        </Card>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- detail
export function VoucherDetail({ id }: { id: string }) {
  const voucher = useVoucher(id);
  const file = useVoucherFile(id);
  const trip = useTrip();
  const online = useIsOnline();
  const [docUrl, setDocUrl] = useState<string | null>(null);
  const [chasing, setChasing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file?.blob) {
      setDocUrl(null);
      return;
    }
    const url = URL.createObjectURL(file.blob);
    setDocUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (voucher === null || !trip) return <div className="space-y-3 p-4"><Skeleton className="h-24" /><Skeleton className="h-72" /></div>;
  if (!voucher) {
    return (
      <div className="p-4">
        <PageHeader title="Voucher not found" back="/vouchers" />
        <EmptyState icon={Ticket} title="We could not find that voucher" body="It may have been replaced after a booking change." action={<Button asChild><Link href="/vouchers">All vouchers</Link></Button>} />
      </div>
    );
  }

  const m = voucher.meta;
  const copyAddr = async () => {
    try {
      await navigator.clipboard.writeText(m.address_local_script ?? "");
      toast.success("Address copied");
    } catch {
      toast.error("Could not copy the address");
    }
  };

  const chase = async () => {
    setChasing(true);
    setError(null);
    try {
      const out = await openCase({ severity: 3, title: `Voucher pending: ${voucher.title}`, description: "Traveller is waiting for this voucher.", source: "voucher" });
      if (out.queued) toast.warning("Saved on your phone. It will reach your Captain when you reconnect.");
      else toast.success(out.message);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setChasing(false);
    }
  };

  const savePack = async () => {
    setSaving(true);
    setError(null);
    try {
      await downloadTripPack();
      toast.success("Saved for offline use.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-6">
      <PageHeader title={voucher.title} subtitle={`${m.supplier}${voucher.day_number ? ` · Day ${voucher.day_number}` : ""}`} back="/vouchers" />
      <div className="space-y-4 px-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge v={voucher} />
          {m.version > 1 && <Badge variant="gold">Updated after your change (v{m.version})</Badge>}
          {voucher.status === "ready" && (file ? <Badge variant="info"><CheckCircle2 className="size-3" />Saved offline</Badge> : <Badge variant="muted">Not saved offline yet</Badge>)}
        </div>

        {voucher.status === "pending" && (
          <Card className="border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-4">
            <div className="flex items-start gap-3">
              <Hourglass className="mt-0.5 size-5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden />
              <div>
                <p className="font-semibold text-amber-950 dark:text-amber-100">This voucher is not ready yet</p>
                <p className="mt-1 text-sm leading-5 text-amber-900 dark:text-amber-100">{m.pending_reason}</p>
              </div>
            </div>
            <Button className="mt-3 w-full" variant="default" onClick={chase} loading={chasing}>Ask my Captain for an update</Button>
          </Card>
        )}

        {voucher.status === "cancelled" && (
          <Card className="p-4 text-sm text-muted-foreground">
            <XCircle className="mb-1 size-5" aria-hidden />
            This voucher was cancelled by a booking change. If it was replaced, the new voucher is in your list.
          </Card>
        )}

        {voucher.status === "ready" && (
          <Card className="overflow-hidden">
            <div className="bg-ink px-4 py-3 text-white">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-200">Show this at check-in</p>
              <p className="font-heading text-lg font-semibold leading-snug">{voucher.title}</p>
            </div>
            <div className="flex flex-col items-center gap-3 p-5">
              {/* The QR stays white with dark modules in dark mode too, or scanners cannot read it */}
              {voucher.qr_data && (
                <div className="rounded-2xl border border-border bg-white p-3">
                  <QRCodeSVG value={voucher.qr_data} size={184} level="M" bgColor="#FFFFFF" fgColor="#0A0A0A" aria-label="Voucher QR code" role="img" />
                </div>
              )}
              <p className="tabular font-mono text-sm font-semibold tracking-wider text-primary">{m.reference}</p>
              <p className="text-xs text-muted-foreground">Booking {trip.booking_id} · {m.pax} travellers</p>
            </div>
            <div className="flex items-center gap-2 border-t border-dashed border-gold/60 bg-gold-50 px-4 py-3 text-xs font-semibold text-gold-700">
              <ShieldCheck className="size-4" aria-hidden /> Already paid in full. Do not pay extra on site.
            </div>
          </Card>
        )}

        <Card className="divide-y divide-border/70">
          {m.time && <Row icon={Clock} label="Time" value={m.time} />}
          {m.contact_name && (
            <div className="flex items-center justify-between gap-3 p-4">
              <div className="flex min-w-0 items-center gap-3">
                <Phone className="size-4 shrink-0 text-gold-600" aria-hidden />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Contact</p>
                  <p className="truncate text-sm font-semibold text-primary">{m.contact_name}</p>
                  <p className="text-xs text-muted-foreground">{m.contact_phone}</p>
                </div>
              </div>
              {m.contact_phone && <Button asChild size="sm"><a href={telHref(m.contact_phone)}><Phone /> Call</a></Button>}
            </div>
          )}
          {m.address_local_script && (
            <div className="p-4">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 size-4 shrink-0 text-gold-600" aria-hidden />
                <div>
                  <p className="text-xs text-muted-foreground">Address in local script</p>
                  <p className="text-sm font-semibold text-primary">{m.address_local_script}</p>
                  {m.address_english && <p className="text-xs text-muted-foreground">{m.address_english}</p>}
                </div>
              </div>
              <Button variant="soft" size="xs" className="mt-2" onClick={copyAddr}><Copy /> Copy address</Button>
            </div>
          )}
          {m.notes && <Row icon={FileText} label="Details" value={m.notes} />}
        </Card>

        {voucher.status === "ready" && (
          <Card className="p-4">
            <p className="text-sm font-semibold text-primary">Original voucher document</p>
            {docUrl ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={docUrl} alt={`Voucher document for ${voucher.title}`} className="mt-3 w-full rounded-xl border border-border" />
                <p className="mt-2 text-xs text-muted-foreground">Stored in this phone's offline storage. Prototype copy: the real product stores the supplier's PDF.</p>
              </>
            ) : (
              <div className="mt-2">
                <p className="text-sm text-muted-foreground">Not saved on this phone yet. Download your trip pack while you have a connection so it works with no signal.</p>
                <Button className="mt-3 w-full" variant="outline" onClick={savePack} loading={saving} disabled={!online}>
                  <CloudDownload /> {online ? "Save for offline" : "Connect to save"}
                </Button>
              </div>
            )}
          </Card>
        )}

        {error && <ErrorNote message={error} />}

        <Button asChild variant="outline" className="w-full">
          <Link href={`/help?q=${encodeURIComponent(`There is a problem with my voucher: ${voucher.title}`)}`}>
            <TriangleAlert /> Something is wrong with this voucher
          </Link>
        </Button>
      </div>
    </div>
  );
}

function Row({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 p-4">
      <Icon className="mt-0.5 size-4 shrink-0 text-gold-600" aria-hidden />
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm text-primary">{value}</p>
      </div>
    </div>
  );
}
