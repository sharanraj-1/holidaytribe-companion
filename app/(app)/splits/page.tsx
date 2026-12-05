"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Copy, HandCoins, Plus, Trash2, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";
import { BackdropHeader } from "@/components/shared/backdrop";
import { Avatar, EmptyState } from "@/components/shared/common";
import { AddExpenseSheet, CATEGORY_ICON } from "@/components/splits/add-expense-sheet";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useDayCards, useExpenses, useSettlements, useSplitMembers, useTrip, useTripClock } from "@/lib/data/hooks";
import { BALI_IMAGES } from "@/lib/mock/tripData";
import { inr, netBalances, rollUp, simplifyDebts } from "@/lib/splits/calc";
import { CATEGORIES, addFriend, buildMembers, deleteExpense, recordSettlement, removeFriend, removeSamples, seedSampleExpenses } from "@/lib/splits/store";
import { formatDay } from "@/lib/time/dates";
import { cn, errorMessage } from "@/lib/utils";

export default function SplitsPage() {
  const trip = useTrip();
  const cards = useDayCards();
  const clock = useTripClock();
  const expenses = useExpenses();
  const friends = useSplitMembers();
  const settlements = useSettlements();

  const [adding, setAdding] = useState(false);
  const [settleOpen, setSettleOpen] = useState(false);
  const [friendName, setFriendName] = useState("");
  const [fallbackText, setFallbackText] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  useEffect(() => {
    if (trip) void seedSampleExpenses(trip).catch((e) => toast.error(`Could not load sample expenses: ${errorMessage(e)}`));
  }, [trip]);

  const members = useMemo(() => (trip && friends ? buildMembers(trip, friends) : []), [trip, friends]);
  const nameOf = (id: string) => members.find((m) => m.id === id)?.name.split(" ")[0] ?? "Someone";

  const calc = useMemo(() => {
    if (!expenses || !settlements) return null;
    const ids = members.map((m) => m.id);
    const net = netBalances(ids, expenses, settlements);
    const guardianOf = Object.fromEntries(members.filter((m) => m.guardianId).map((m) => [m.id, m.guardianId!]));
    const debts = simplifyDebts(rollUp(net, guardianOf));
    const paid: Record<string, number> = {};
    const owes: Record<string, number> = {};
    expenses.forEach((e) => {
      paid[e.paid_by] = (paid[e.paid_by] ?? 0) + e.amount_paise;
      Object.entries(e.owed).forEach(([id, v]) => (owes[id] = (owes[id] ?? 0) + v));
    });
    const total = expenses.reduce((a, e) => a + e.amount_paise, 0);
    const byCat = CATEGORIES.map((c) => ({ ...c, paise: expenses.filter((e) => e.category === c.id).reduce((a, e) => a + e.amount_paise, 0) })).filter((c) => c.paise > 0).sort((a, b) => b.paise - a.paise);
    return { net, debts, paid, owes, total, byCat };
  }, [expenses, settlements, members]);

  if (!trip || !cards || !clock || !expenses || !friends || !settlements || !calc) return <div className="space-y-3 p-4"><Skeleton className="h-40" /><Skeleton className="h-48" /><Skeleton className="h-48" /></div>;

  const hasSamples = expenses.some((e) => e.id.startsWith("sample-"));
  const maxCat = Math.max(1, ...calc.byCat.map((c) => c.paise));

  const summary = () => {
    const lines = [
      `${trip.title} expense summary`,
      `Total spend: ${inr(calc.total)} across ${expenses.length} expense${expenses.length === 1 ? "" : "s"}`,
      "",
      ...(calc.byCat.length ? ["By category:", ...calc.byCat.map((c) => `- ${c.label}: ${inr(c.paise)}`), ""] : []),
      "Balances:",
      ...members.map((m) => {
        const n = calc.net[m.id] ?? 0;
        return `- ${m.name.split(" ")[0]}: ${n > 0 ? `gets back ${inr(n)}` : n < 0 ? `owes ${inr(-n)}` : "all settled"}${m.guardianId && n !== 0 ? ` (settled by ${nameOf(m.guardianId)})` : ""}`;
      }),
      "",
      calc.debts.length ? "To settle up:" : "Everyone is settled up.",
      ...calc.debts.map((d) => `- ${nameOf(d.from)} pays ${nameOf(d.to)} ${inr(d.amount_paise)}`),
      "",
      "Made with Holiday Tribe Companion (prototype)",
    ];
    return lines.join("\n");
  };

  const share = async () => {
    const text = summary();
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Summary copied. Paste it into your family chat.");
    } catch {
      // clipboard blocked: show the text so it can still be copied by hand
      toast.error("Could not copy automatically. The summary is open so you can copy it yourself.");
      setFallbackText(text);
    }
  };

  const settle = async (d: { from: string; to: string; amount_paise: number }) => {
    try {
      await recordSettlement(d.from, d.to, d.amount_paise);
      toast.success(`Marked: ${nameOf(d.from)} paid ${nameOf(d.to)} ${inr(d.amount_paise)}.`);
    } catch (e) {
      toast.error(`Could not record the payment: ${errorMessage(e)}`);
    }
  };

  const addPerson = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = friendName.trim();
    if (!name) return void toast.error("Type the person's name first.");
    if (members.some((m) => m.name.toLowerCase() === name.toLowerCase())) return void toast.error(`${name} is already in the group.`);
    try {
      await addFriend(name);
      setFriendName("");
    } catch (err) {
      toast.error(`Could not add ${name}: ${errorMessage(err)}`);
    }
  };

  return (
    <div className="pb-8">
      <BackdropHeader image={BALI_IMAGES.day2_temple} title="Split expenses" subtitle="Who paid, who owes, no maths" back="/" className="pb-6">
        <div className="glass mt-5 rounded-2xl p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-300">Group spend</p>
          <p className="tabular font-heading text-3xl font-semibold leading-tight">{inr(calc.total)}</p>
          <p className="text-xs text-zinc-600 dark:text-zinc-300">{expenses.length} expense{expenses.length === 1 ? "" : "s"} · {members.length} people</p>
        </div>
      </BackdropHeader>

      <div className="mt-4 space-y-5 px-4">
        {hasSamples && (
          <div className="flex items-start gap-3 rounded-2xl border border-gold/60 bg-gold-50 p-3.5 text-xs leading-5">
            <p className="flex-1">These are sample expenses so you can see how splitting works. Delete them any time.</p>
            <button onClick={() => void removeSamples().then(() => toast.success("Sample expenses removed.")).catch((e) => toast.error(`Could not remove: ${errorMessage(e)}`))} className="shrink-0 font-semibold text-gold-700 underline-offset-2 hover:underline">
              Remove samples
            </button>
          </div>
        )}

        <section aria-labelledby="group">
          <h2 id="group" className="mb-2 flex items-center gap-2 font-heading text-lg font-semibold text-primary"><Users className="size-4 text-teal-ink" aria-hidden /> The group</h2>
          <Card className="p-3.5">
            <ul className="flex flex-wrap gap-2">
              {members.map((m) => (
                <li key={m.id} className="flex items-center gap-2 rounded-full bg-secondary py-1 pl-1 pr-3 text-sm font-medium">
                  <Avatar name={m.name} size={28} tone={m.custom ? "gold" : "dark"} className="ring-0" />
                  {m.name.split(" ")[0]}
                  {m.guardianId && <span className="text-[10px] font-normal text-muted-foreground">(child)</span>}
                  {m.custom && (
                    <button onClick={() => void removeFriend(m.id).catch((e) => toast.error(errorMessage(e)))} className="-mr-1 rounded-full p-0.5 text-muted-foreground hover:bg-black/10" aria-label={`Remove ${m.name}`}>
                      <X className="size-3.5" aria-hidden />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <form onSubmit={addPerson} className="mt-3 flex gap-2">
              <label htmlFor="friend" className="sr-only">Add a friend to the group</label>
              <Input id="friend" value={friendName} onChange={(e) => setFriendName(e.target.value)} placeholder="Add a friend you met" maxLength={30} className="h-10 text-sm" />
              <Button type="submit" size="sm" variant="soft"><UserPlus /> Add</Button>
            </form>
          </Card>
        </section>

        {expenses.length === 0 ? (
          <EmptyState icon={HandCoins} title="No expenses yet" body="Add the first one and we will work out who owes who." action={<Button variant="accent" size="sm" onClick={() => setAdding(true)}><Plus /> Add expense</Button>} />
        ) : (
          <>
            <section aria-labelledby="by-cat">
              <h2 id="by-cat" className="mb-2 font-heading text-lg font-semibold text-primary">Where the money went</h2>
              <Card className="space-y-3 p-4">
                {calc.byCat.map((c) => {
                  const Icon = CATEGORY_ICON[c.id];
                  return (
                    <div key={c.id}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 font-semibold text-primary"><Icon className="size-3.5" aria-hidden />{c.label}</span>
                        <span className="tabular text-muted-foreground"><b className="text-foreground">{inr(c.paise)}</b> · {Math.round((c.paise / calc.total) * 100)}%</span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${c.label}: ${inr(c.paise)}`}>
                        <div className="h-full rounded-full ring-1 ring-inset ring-black/10 transition-all duration-700 dark:ring-0" style={{ width: `${(c.paise / maxCat) * 100}%`, background: c.color }} />
                      </div>
                    </div>
                  );
                })}
              </Card>
            </section>

            <section aria-labelledby="balances">
              <h2 id="balances" className="mb-2 font-heading text-lg font-semibold text-primary">Balances</h2>
              <Card className="divide-y divide-border/70">
                {members.map((m) => {
                  const n = calc.net[m.id] ?? 0;
                  return (
                    <div key={m.id} className="flex items-center gap-3 p-3.5">
                      <Avatar name={m.name} size={40} tone={m.custom ? "gold" : "dark"} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-primary">{m.name.split(" ")[0]}</p>
                        <p className="tabular text-xs text-muted-foreground">Paid {inr(calc.paid[m.id] ?? 0)} · share {inr(calc.owes[m.id] ?? 0)}</p>
                      </div>
                      <span
                        className={cn(
                          "tabular rounded-full px-3 py-1 text-xs font-bold",
                          // gets back = teal (good news, calm), owes = red (unchanged)
                          n > 0 && "bg-teal-wash text-teal-ink ring-1 ring-inset ring-teal-ink/25",
                          n < 0 && "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300",
                          n === 0 && "bg-secondary text-muted-foreground",
                        )}
                      >
                        {n > 0 ? `gets back ${inr(n)}` : n < 0 ? `owes ${inr(-n)}` : "settled"}
                      </span>
                    </div>
                  );
                })}
              </Card>
            </section>

            <section aria-labelledby="who-owes">
              <h2 id="who-owes" className="mb-2 font-heading text-lg font-semibold text-primary">Who owes who</h2>
              <Card className="p-4">
                {calc.debts.length === 0 ? (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground"><Check className="size-4 text-teal-ink" aria-hidden /> Everyone is settled up.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {calc.debts.map((d) => (
                      <li key={`${d.from}-${d.to}`} className="flex items-center gap-2 text-sm">
                        <span className="font-semibold text-red-700 dark:text-red-300">{nameOf(d.from)}</span>
                        <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden />
                        <span className="font-semibold text-teal-ink">{nameOf(d.to)}</span>
                        <span className="tabular ml-auto font-bold text-primary">{inr(d.amount_paise)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Button variant="gold" size="sm" onClick={() => setSettleOpen(true)} disabled={calc.debts.length === 0}>Settle up</Button>
                  <Button variant="outline" size="sm" onClick={() => void share()}><Copy /> Share summary</Button>
                </div>
              </Card>
            </section>

            <section aria-labelledby="all-expenses">
              <h2 id="all-expenses" className="mb-2 font-heading text-lg font-semibold text-primary">All expenses</h2>
              <ul className="space-y-2">
                {expenses.map((e) => {
                  const Icon = CATEGORY_ICON[e.category];
                  const card = cards.find((c) => c.day_number === e.day_number);
                  const n = Object.keys(e.owed).length;
                  return (
                    <li key={e.id}>
                      <Card className="flex items-center gap-3 p-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-teal-ink"><Icon className="size-[18px]" aria-hidden /></span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-primary">{e.description}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {nameOf(e.paid_by)} paid · split {n === 1 ? `for ${nameOf(Object.keys(e.owed)[0])}` : `${n} ways`} · Day {e.day_number}{card ? `, ${formatDay(card.date, { day: "numeric", month: "short" })}` : ""}
                          </p>
                        </div>
                        <p className="tabular text-sm font-bold text-primary">{inr(e.amount_paise)}</p>
                        <button
                          onClick={() => {
                            if (confirmDelete !== e.id) return setConfirmDelete(e.id);
                            setConfirmDelete(null);
                            void deleteExpense(e.id).catch((err) => toast.error(`Could not delete: ${errorMessage(err)}`));
                          }}
                          className={cn("rounded-full p-2 transition", confirmDelete === e.id ? "bg-red-600 text-white" : "text-muted-foreground hover:bg-secondary")}
                          aria-label={confirmDelete === e.id ? `Tap again to delete ${e.description}` : `Delete ${e.description}`}
                          onBlur={() => setConfirmDelete((c) => (c === e.id ? null : c))}
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      </Card>
                    </li>
                  );
                })}
              </ul>
            </section>
          </>
        )}
      </div>

      <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 mt-5 border-t border-border/70 bg-background/90 px-4 py-3 backdrop-blur">
        <Button size="lg" variant="accent" className="w-full" onClick={() => setAdding(true)}><Plus /> Add expense</Button>
      </div>

      <AddExpenseSheet open={adding} onClose={() => setAdding(false)} members={members} cards={cards} defaultDay={clock.currentDay ?? 1} />

      <Sheet open={settleOpen} onOpenChange={setSettleOpen}>
        <SheetContent>
          <SheetTitle className="pr-10">Settle up</SheetTitle>
          <SheetDescription>The fewest payments that clear everyone. Tap Mark as settled once the money has changed hands.</SheetDescription>
          {calc.debts.length === 0 ? (
            <p className="mt-4 flex items-center gap-2 rounded-2xl bg-secondary p-4 text-sm"><Check className="size-4 text-teal-ink" aria-hidden /> Everyone is settled up.</p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {calc.debts.map((d) => (
                <li key={`${d.from}-${d.to}`} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5">
                  <p className="min-w-0 flex-1 text-sm">
                    <b>{nameOf(d.from)}</b> owes <b>{nameOf(d.to)}</b> <span className="tabular font-bold">{inr(d.amount_paise)}</span>
                  </p>
                  <Button size="xs" variant="soft" onClick={() => void settle(d)}>Mark as settled</Button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[11px] leading-4 text-muted-foreground">This only keeps your own record. No money moves through this app.</p>
          <Button className="mt-4 w-full" onClick={() => setSettleOpen(false)}>Done</Button>
        </SheetContent>
      </Sheet>

      <Sheet open={fallbackText !== null} onOpenChange={(v) => !v && setFallbackText(null)}>
        <SheetContent>
          <SheetTitle className="pr-10">Expense summary</SheetTitle>
          <SheetDescription>Select the text and copy it.</SheetDescription>
          <textarea readOnly value={fallbackText ?? ""} onFocus={(e) => e.currentTarget.select()} className="mt-3 h-64 w-full rounded-xl border border-input bg-card p-3 font-mono text-xs" aria-label="Expense summary text" />
        </SheetContent>
      </Sheet>
    </div>
  );
}
