// All money is integer minor units (paise/cents) in the trip's base currency.
// shortcut: every currency is treated as 2 decimals (JPY etc. would be off by 100x), upgrade if zero-decimal currencies are needed.

export type Expense = { paidBy: string; shares: Record<string, number> };
export type Payment = { from: string; to: string; amount: number };
export type Row = { id: string; paid: number; share: number; settled: number; net: number };

export const toBase = (amountMinor: number, rate: number) => Math.round(amountMinor * rate);

// Largest-remainder split so the parts always sum exactly to total.
export function splitByWeights(total: number, weights: Record<string, number>): Record<string, number> {
  const ids = Object.keys(weights);
  const sum = ids.reduce((s, id) => s + weights[id], 0);
  if (!ids.length || sum <= 0) return {};
  const out: Record<string, number> = {};
  const frac: [string, number][] = [];
  let given = 0;
  for (const id of ids) {
    const exact = (total * weights[id]) / sum;
    out[id] = Math.floor(exact);
    given += out[id];
    frac.push([id, exact - out[id]]);
  }
  frac.sort((a, b) => b[1] - a[1]);
  for (let i = 0; i < total - given; i++) out[frac[i % frac.length][0]]++;
  return out;
}

export const splitEqual = (total: number, ids: string[]) =>
  splitByWeights(total, Object.fromEntries(ids.map((id) => [id, 1])));

export function balances(members: string[], expenses: Expense[], payments: Payment[]): Row[] {
  const rows = new Map<string, Row>(members.map((id) => [id, { id, paid: 0, share: 0, settled: 0, net: 0 }]));
  for (const e of expenses) {
    const total = Object.values(e.shares).reduce((s, v) => s + v, 0);
    const payer = rows.get(e.paidBy);
    if (payer) payer.paid += total;
    for (const [id, v] of Object.entries(e.shares)) {
      const r = rows.get(id);
      if (r) r.share += v;
    }
  }
  for (const p of payments) {
    const from = rows.get(p.from);
    const to = rows.get(p.to);
    if (from) from.settled += p.amount;
    if (to) to.settled -= p.amount;
  }
  for (const r of rows.values()) r.net = r.paid - r.share + r.settled;
  return [...rows.values()];
}

// Greedy match of the biggest debtor to the biggest creditor: at most n-1 transfers.
export function settle(nets: Record<string, number>): Payment[] {
  const owes = Object.entries(nets).filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v }));
  const gets = Object.entries(nets).filter(([, v]) => v > 0).map(([id, v]) => ({ id, v }));
  owes.sort((a, b) => b.v - a.v);
  gets.sort((a, b) => b.v - a.v);
  const out: Payment[] = [];
  let i = 0;
  let j = 0;
  while (i < owes.length && j < gets.length) {
    const amount = Math.min(owes[i].v, gets[j].v);
    out.push({ from: owes[i].id, to: gets[j].id, amount });
    owes[i].v -= amount;
    gets[j].v -= amount;
    if (owes[i].v === 0) i++;
    if (gets[j].v === 0) j++;
  }
  return out;
}
