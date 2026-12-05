"use client";

import { useState } from "react";
import { BedDouble, Car, Coins, Footprints, Receipt, ShoppingBag, Utensils } from "lucide-react";
import { ErrorNote } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { computeSplit, inr, parsePaise, type SplitType } from "@/lib/splits/calc";
import { CATEGORIES, addExpense, type Member } from "@/lib/splits/store";
import { formatDay } from "@/lib/time/dates";
import { cn, errorMessage } from "@/lib/utils";
import type { DayCard, ExpenseCategory } from "@/lib/types";

export const CATEGORY_ICON: Record<ExpenseCategory, React.ComponentType<{ className?: string }>> = {
  food: Utensils,
  transport: Car,
  shopping: ShoppingBag,
  activities: Footprints,
  stay: BedDouble,
  tips: Coins,
  other: Receipt,
};

const SPLIT_TYPES: { id: SplitType; label: string; hint: string; unit: string }[] = [
  { id: "equal", label: "Equal", hint: "Everyone pays the same", unit: "" },
  { id: "exact", label: "Exact", hint: "Type what each person owes", unit: "₹" },
  { id: "percent", label: "Percent", hint: "Percentages must make 100", unit: "%" },
  { id: "shares", label: "Shares", hint: "2 shares pay double 1 share", unit: "shares" },
];

const fieldClass =
  "h-12 w-full rounded-xl border border-input bg-card px-3 text-base shadow-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-0";

export function AddExpenseSheet({
  open,
  onClose,
  members,
  cards,
  defaultDay,
}: {
  open: boolean;
  onClose: () => void;
  members: Member[];
  cards: DayCard[];
  defaultDay: number;
}) {
  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="max-h-[94dvh]">{open && <Form members={members} cards={cards} defaultDay={defaultDay} onClose={onClose} />}</SheetContent>
    </Sheet>
  );
}

function Form({ members, cards, defaultDay, onClose }: { members: Member[]; cards: DayCard[]; defaultDay: number; onClose: () => void }) {
  const [description, setDescription] = useState("");
  const [amountRaw, setAmountRaw] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("food");
  const [paidBy, setPaidBy] = useState(members[0]?.id ?? "");
  const [day, setDay] = useState(String(defaultDay));
  const [splitType, setSplitType] = useState<SplitType>("equal");
  const [participants, setParticipants] = useState<string[]>(members.map((m) => m.id));
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<{ description?: string; amount?: string; split?: string }>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? id;
  const toggle = (id: string) => setParticipants((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const changeType = (t: SplitType) => {
    setSplitType(t);
    setErrors((e) => ({ ...e, split: undefined }));
    setValues(t === "shares" ? Object.fromEntries(participants.map((p) => [p, "1"])) : {});
  };

  /** Numeric values for the chosen split type (exact is typed in rupees, stored as paise). */
  const numericValues = (): Record<string, number> =>
    Object.fromEntries(
      participants.map((p) => {
        const raw = values[p] ?? "";
        if (splitType === "exact") return [p, parsePaise(raw) ?? 0];
        const n = Number(raw.replace(/,/g, ""));
        return [p, Number.isFinite(n) ? n : 0];
      }),
    );

  const total = parsePaise(amountRaw);
  const live = total ? computeSplit(total, { type: splitType, participants, values: numericValues() }, nameOf) : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    const next: typeof errors = {};
    if (!description.trim()) next.description = "Say what the expense was for.";
    if (total === null || total <= 0) next.amount = "Enter the amount in rupees, for example 2400 or 1250.50.";
    const result = total ? computeSplit(total, { type: splitType, participants, values: numericValues() }, nameOf) : null;
    if (result && !result.ok) next.split = result.error;
    if (!total && participants.length === 0) next.split = "Choose at least one person to split with.";
    setErrors(next);
    if (Object.keys(next).length > 0 || !total || !result || !result.ok) return;

    setBusy(true);
    try {
      await addExpense({
        description: description.trim(),
        amount_paise: total,
        category,
        paid_by: paidBy,
        day_number: Number(day),
        split_type: splitType,
        owed: result.owed,
      });
      onClose();
    } catch (err) {
      setSaveError(`Could not save the expense: ${errorMessage(err)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="pr-10">
        <SheetTitle>Add an expense</SheetTitle>
        <SheetDescription>Saved on this phone, so it works offline.</SheetDescription>
      </div>

      <div>
        <label htmlFor="x-desc" className="mb-1.5 block text-sm font-semibold text-primary">What was it for?</label>
        <Input id="x-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={80} placeholder="Lunch, taxi, souvenirs..." aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? "x-desc-err" : undefined} />
        {errors.description && <p id="x-desc-err" role="alert" className="mt-1 text-xs font-medium text-red-700 dark:text-red-300">{errors.description}</p>}
      </div>

      <div>
        <label htmlFor="x-amt" className="mb-1.5 block text-sm font-semibold text-primary">Amount (₹)</label>
        <Input id="x-amt" inputMode="decimal" value={amountRaw} onChange={(e) => setAmountRaw(e.target.value)} placeholder="0" className="tabular font-heading text-xl font-semibold" aria-invalid={Boolean(errors.amount)} aria-describedby={errors.amount ? "x-amt-err" : undefined} />
        {errors.amount && <p id="x-amt-err" role="alert" className="mt-1 text-xs font-medium text-red-700 dark:text-red-300">{errors.amount}</p>}
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold text-primary">Category</legend>
        <div className="grid grid-cols-4 gap-1.5" role="radiogroup">
          {CATEGORIES.map((c) => {
            const Icon = CATEGORY_ICON[c.id];
            const on = category === c.id;
            return (
              <button key={c.id} type="button" role="radio" aria-checked={on} onClick={() => setCategory(c.id)} className={cn("flex flex-col items-center gap-1 rounded-xl border-2 px-1 py-2 text-[10px] font-semibold leading-tight transition active:scale-95", on ? "border-teal-ink bg-teal-wash text-foreground" : "border-border bg-card text-muted-foreground")}>
                <Icon className="size-4" aria-hidden />
                <span className="text-center">{c.label.split(" ")[0]}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="x-paid" className="mb-1.5 block text-sm font-semibold text-primary">Paid by</label>
          <select id="x-paid" value={paidBy} onChange={(e) => setPaidBy(e.target.value)} className={fieldClass}>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name.split(" ")[0]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="x-day" className="mb-1.5 block text-sm font-semibold text-primary">Date</label>
          <select id="x-day" value={day} onChange={(e) => setDay(e.target.value)} className={fieldClass}>
            {cards.map((c) => <option key={c.id} value={c.day_number}>Day {c.day_number}: {formatDay(c.date, { day: "numeric", month: "short" })}</option>)}
          </select>
        </div>
      </div>

      <div role="group" aria-labelledby="x-split-label">
        <div className="mb-1.5 flex items-center justify-between">
          <span id="x-split-label" className="text-sm font-semibold text-primary">Split between</span>
          <button type="button" onClick={() => setParticipants(participants.length === members.length ? [] : members.map((m) => m.id))} className="text-xs font-semibold text-teal-ink">
            {participants.length === members.length ? "Clear selection" : "Select everyone"}
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {members.map((m) => {
            const on = participants.includes(m.id);
            return (
              <button key={m.id} type="button" aria-pressed={on} onClick={() => toggle(m.id)} className={cn("rounded-full border px-3.5 py-2 text-sm font-medium transition", on ? "border-teal-ink bg-teal-wash text-teal-ink" : "border-border bg-card text-muted-foreground")}>
                {m.name.split(" ")[0]}
              </button>
            );
          })}
        </div>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold text-primary">How to split</legend>
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-secondary p-1" role="radiogroup">
          {SPLIT_TYPES.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={splitType === t.id} onClick={() => changeType(t.id)} className={cn("rounded-lg py-2 text-xs font-semibold transition", splitType === t.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground")}>
              {t.label}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">{SPLIT_TYPES.find((t) => t.id === splitType)!.hint}</p>

        {splitType !== "equal" && participants.length > 0 && (
          <ul className="mt-2 space-y-2">
            {participants.map((p) => (
              <li key={p} className="flex items-center gap-3">
                <label htmlFor={`x-v-${p}`} className="w-20 shrink-0 truncate text-sm font-medium text-primary">{nameOf(p).split(" ")[0]}</label>
                <div className="flex flex-1 items-center gap-2">
                  <Input id={`x-v-${p}`} inputMode="decimal" value={values[p] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [p]: e.target.value }))} placeholder="0" className="h-10 text-sm" />
                  <span className="w-12 shrink-0 text-xs text-muted-foreground">{SPLIT_TYPES.find((t) => t.id === splitType)!.unit}</span>
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* live feedback so the traveller sees what each person will owe, or what is wrong */}
        {live && live.ok && participants.length > 0 && (
          <p className="mt-2 rounded-xl bg-secondary px-3 py-2 text-xs text-muted-foreground">
            {participants.map((p) => `${nameOf(p).split(" ")[0]} ${inr(live.owed[p] ?? 0)}`).join(" · ")}
          </p>
        )}
        {live && !live.ok && splitType !== "equal" && <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300">{live.error}</p>}
        {errors.split && <p role="alert" className="mt-1 text-xs font-medium text-red-700 dark:text-red-300">{errors.split}</p>}
      </fieldset>

      {saveError && <ErrorNote message={saveError} />}
      <Button type="submit" size="lg" variant="accent" className="w-full" loading={busy}>Save expense</Button>
    </form>
  );
}
