export type Currency = 'PKR' | 'USD';
export type SplitType = 'equal' | 'exact' | 'shares';

export interface Member {
  id: string;
  name: string;
}

export interface Expense {
  id: string;
  title: string;
  /** Amount in minor units (paisa or cents) so sums never drift. */
  amount: number;
  paidBy: string;
  splitType: SplitType;
  /** equal: participant ids → 1. exact: id → minor units. shares: id → share count. */
  split: Record<string, number>;
  category: string;
  date: string;
}

export interface Settlement {
  id: string;
  from: string;
  to: string;
  amount: number;
  date: string;
}

export interface Group {
  id: string;
  name: string;
  currency: Currency;
  members: Member[];
  expenses: Expense[];
  settlements: Settlement[];
}

export interface Transfer {
  from: string;
  to: string;
  amount: number;
}

export const toMinor = (value: number) => Math.round(value * 100);
export const fromMinor = (minor: number) => minor / 100;

export function formatMoney(minor: number, currency: Currency): string {
  return new Intl.NumberFormat(currency === 'PKR' ? 'en-PK' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'PKR' ? 0 : 2,
    minimumFractionDigits: currency === 'PKR' ? 0 : 2,
  }).format(fromMinor(minor));
}

/**
 * Divides `total` minor units by weights. Leftover units from rounding go to the
 * largest fractional remainders first, so the parts always add up to `total` exactly.
 */
export function allocate(total: number, weights: Record<string, number>): Record<string, number> {
  const entries = Object.entries(weights).filter(([, w]) => w > 0);
  const sum = entries.reduce((s, [, w]) => s + w, 0);
  if (sum === 0) return {};
  const raw = entries.map(([id, w]) => ({ id, exact: (total * w) / sum }));
  const result: Record<string, number> = {};
  let assigned = 0;
  for (const r of raw) {
    result[r.id] = Math.floor(r.exact);
    assigned += result[r.id];
  }
  const byRemainder = [...raw].sort((a, b) => (b.exact % 1) - (a.exact % 1) || a.id.localeCompare(b.id));
  for (let i = 0; i < total - assigned; i++) result[byRemainder[i % byRemainder.length].id] += 1;
  return result;
}

/** What each member owes for one expense, in minor units. */
export function shareOf(expense: Expense): Record<string, number> {
  if (expense.splitType === 'exact') return { ...expense.split };
  return allocate(expense.amount, expense.split);
}

/** Positive balance: the group owes this member. Negative: they owe the group. */
export function balances(group: Group): Record<string, number> {
  const bal: Record<string, number> = Object.fromEntries(group.members.map((m) => [m.id, 0]));
  for (const e of group.expenses) {
    bal[e.paidBy] = (bal[e.paidBy] ?? 0) + e.amount;
    for (const [id, owed] of Object.entries(shareOf(e))) bal[id] = (bal[id] ?? 0) - owed;
  }
  for (const s of group.settlements) {
    bal[s.from] = (bal[s.from] ?? 0) + s.amount;
    bal[s.to] = (bal[s.to] ?? 0) - s.amount;
  }
  return bal;
}

/**
 * Turns balances into a short list of payments. It repeatedly matches the largest
 * debtor with the largest creditor, which settles n people in at most n − 1 payments.
 */
export function settleUp(bal: Record<string, number>): Transfer[] {
  const debtors = Object.entries(bal).filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v }));
  const creditors = Object.entries(bal).filter(([, v]) => v > 0).map(([id, v]) => ({ id, v }));
  const transfers: Transfer[] = [];
  while (debtors.length && creditors.length) {
    debtors.sort((a, b) => b.v - a.v);
    creditors.sort((a, b) => b.v - a.v);
    const d = debtors[0];
    const c = creditors[0];
    const amount = Math.min(d.v, c.v);
    transfers.push({ from: d.id, to: c.id, amount });
    d.v -= amount;
    c.v -= amount;
    if (d.v === 0) debtors.shift();
    if (c.v === 0) creditors.shift();
  }
  return transfers;
}

export function totalSpent(group: Group): number {
  return group.expenses.reduce((s, e) => s + e.amount, 0);
}
