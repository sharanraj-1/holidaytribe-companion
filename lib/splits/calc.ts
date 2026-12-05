/**
 * Expense-splitting maths. Pure functions with no imports, so they are easy to test.
 * All money is whole paise (integers), never floats, so splits always add up exactly.
 */
export type SplitType = "equal" | "exact" | "percent" | "shares";

export interface SplitInput {
  type: SplitType;
  /** member ids sharing the cost */
  participants: string[];
  /** exact: paise per member, percent: percent per member, shares: share count per member */
  values?: Record<string, number>;
}

export type SplitResult = { ok: true; owed: Record<string, number> } | { ok: false; error: string };

export const inr = (paise: number): string =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: paise % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 }).format(paise / 100);

/** Turn "1,250.50" into paise (125050). Returns null for anything that is not a plain amount. */
export function parsePaise(raw: string): number | null {
  const s = raw.replace(/[,\s₹]/g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

/** Split `total` whole paise in proportion to `weights`, giving leftovers to the largest fractions so the parts sum to `total`. */
export function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / sum);
  const out = raw.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; left > 0; k = (k + 1) % order.length, left--) out[order[k].i] += 1;
  return out;
}

export function computeSplit(totalPaise: number, input: SplitInput, nameOf: (id: string) => string = (id) => id): SplitResult {
  const { type, participants, values = {} } = input;
  if (!Number.isInteger(totalPaise) || totalPaise <= 0) return { ok: false, error: "Enter an amount greater than zero." };
  if (participants.length === 0) return { ok: false, error: "Choose at least one person to split with." };

  let parts: number[];
  if (type === "equal") {
    parts = allocate(totalPaise, participants.map(() => 1));
  } else if (type === "exact") {
    parts = participants.map((p) => Math.round(values[p] ?? 0));
    const sum = parts.reduce((a, b) => a + b, 0);
    if (sum !== totalPaise) {
      const diff = totalPaise - sum;
      return { ok: false, error: `Amounts add up to ${inr(sum)}. ${diff > 0 ? `${inr(diff)} left to assign.` : `${inr(-diff)} too much.`}` };
    }
  } else if (type === "percent") {
    const pcts = participants.map((p) => values[p] ?? 0);
    const sum = pcts.reduce((a, b) => a + b, 0);
    if (Math.abs(sum - 100) > 0.001) return { ok: false, error: `Percentages add up to ${Math.round(sum * 100) / 100}%. They must make 100%.` };
    parts = allocate(totalPaise, pcts);
  } else {
    const shares = participants.map((p) => values[p] ?? 0);
    if (shares.some((s) => s < 0 || !Number.isFinite(s))) return { ok: false, error: "Shares cannot be negative." };
    if (shares.reduce((a, b) => a + b, 0) <= 0) return { ok: false, error: `Give at least one person a share (${participants.map(nameOf).join(", ")}).` };
    parts = allocate(totalPaise, shares);
  }

  const owed: Record<string, number> = {};
  participants.forEach((p, i) => (owed[p] = (owed[p] ?? 0) + parts[i]));
  return { ok: true, owed };
}

export interface ExpenseLite {
  paid_by: string;
  amount_paise: number;
  owed: Record<string, number>;
}
export interface SettlementLite {
  from: string;
  to: string;
  amount_paise: number;
}

/** Positive = the group owes this person. Negative = this person owes the group. */
export function netBalances(memberIds: string[], expenses: ExpenseLite[], settlements: SettlementLite[]): Record<string, number> {
  const net: Record<string, number> = Object.fromEntries(memberIds.map((id) => [id, 0]));
  const add = (id: string, n: number) => (net[id] = (net[id] ?? 0) + n);
  for (const e of expenses) {
    add(e.paid_by, e.amount_paise);
    for (const [id, share] of Object.entries(e.owed)) add(id, -share);
  }
  for (const s of settlements) {
    add(s.from, s.amount_paise); // the payer has cleared that much of what they owed
    add(s.to, -s.amount_paise);
  }
  return net;
}

/**
 * Children do not pay each other back: roll a dependent's balance into their guardian's so the
 * "who owes who" list only has adults in it. `guardianOf` maps a child's id to a guardian's id.
 */
export function rollUp(net: Record<string, number>, guardianOf: Record<string, string>): Record<string, number> {
  const out = { ...net };
  for (const [child, guardian] of Object.entries(guardianOf)) {
    if (child in out && guardian in out) {
      out[guardian] += out[child];
      out[child] = 0;
    }
  }
  return out;
}

export interface Debt {
  from: string;
  to: string;
  amount_paise: number;
}

/** Fewest payments that clear everyone: repeatedly match the biggest debtor with the biggest creditor. */
export function simplifyDebts(net: Record<string, number>): Debt[] {
  const creditors = Object.entries(net).filter(([, v]) => v > 0).map(([id, v]) => ({ id, v })).sort((a, b) => b.v - a.v);
  const debtors = Object.entries(net).filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v })).sort((a, b) => b.v - a.v);
  const out: Debt[] = [];
  let i = 0;
  let j = 0;
  while (i < creditors.length && j < debtors.length) {
    const pay = Math.min(creditors[i].v, debtors[j].v);
    if (pay > 0) out.push({ from: debtors[j].id, to: creditors[i].id, amount_paise: pay });
    creditors[i].v -= pay;
    debtors[j].v -= pay;
    if (creditors[i].v === 0) i++;
    if (debtors[j].v === 0) j++;
  }
  return out;
}
