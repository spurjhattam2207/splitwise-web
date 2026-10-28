import { supabase } from "@/lib/supabase/client";
import { balances, type Expense, type Payment } from "@/lib/settle";

export type Trip = {
  id: string; name: string; invite_code: string; base_currency: string; created_by: string;
  trip_members: { user_id: string }[];
  trip_currencies: { code: string; rate_to_base: number }[];
};
export type ExpenseRow = {
  id: string; trip_id: string; spent_on: string; title: string; currency: string; amount_minor: number;
  rate: number; amount_base_minor: number; paid_by: string; created_by: string;
  expense_shares: { user_id: string; share_base_minor: number }[];
};
export type SettlementRow = {
  id: string; trip_id: string; from_user: string; to_user: string; amount_base_minor: number;
  paid_on: string; note: string | null; created_by: string;
};
export type Data = { trips: Trip[]; expenses: ExpenseRow[]; settlements: SettlementRow[]; names: Record<string, string> };

// One round of fetches for all my trips (or one trip); RLS already limits rows to trips I belong to.
export async function loadData(tripId?: string): Promise<Data> {
  let tq = supabase.from("trips").select("*, trip_members(user_id), trip_currencies(code, rate_to_base)").order("created_at", { ascending: false });
  let eq = supabase.from("expenses").select("*, expense_shares(user_id, share_base_minor)").order("spent_on", { ascending: false }).order("created_at", { ascending: false });
  let sq = supabase.from("settlements").select("*").order("paid_on", { ascending: false }).order("created_at", { ascending: false });
  if (tripId) { tq = tq.eq("id", tripId); eq = eq.eq("trip_id", tripId); sq = sq.eq("trip_id", tripId); }
  const [t, e, s, p] = await Promise.all([tq, eq, sq, supabase.from("profiles").select("id, username")]);
  const err = t.error || e.error || s.error || p.error;
  if (err) throw err;
  return {
    trips: t.data as Trip[],
    expenses: e.data as ExpenseRow[],
    settlements: s.data as SettlementRow[],
    names: Object.fromEntries((p.data ?? []).map((r) => [r.id, r.username])),
  };
}

export const tripBalances = (d: Data, trip: Trip) =>
  balances(
    trip.trip_members.map((m) => m.user_id),
    d.expenses.filter((x) => x.trip_id === trip.id).map<Expense>((x) => ({
      paidBy: x.paid_by,
      shares: Object.fromEntries(x.expense_shares.map((s) => [s.user_id, s.share_base_minor])),
    })),
    d.settlements.filter((x) => x.trip_id === trip.id).map<Payment>((x) => ({ from: x.from_user, to: x.to_user, amount: x.amount_base_minor })),
  );
