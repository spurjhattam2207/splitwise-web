"use client";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import type { ExpenseRow, Trip } from "@/lib/data";
import { splitByWeights, splitEqual, toBase } from "@/lib/settle";
import { supabase } from "@/lib/supabase/client";
import { money, toMinor } from "@/lib/utils";

type Mode = "equal" | "exact" | "percent";
const MODES: { id: Mode; label: string }[] = [
  { id: "equal", label: "Equal" },
  { id: "exact", label: "Exact amounts" },
  { id: "percent", label: "Percent" },
];

export function ExpenseDialog({ trip, names, me, expense, onClose, onSaved }: {
  trip: Trip; names: Record<string, string>; me: string; expense: ExpenseRow | null;
  onClose: () => void; onSaved: () => void;
}) {
  const members = trip.trip_members.map((m) => m.user_id);
  const rates = Object.fromEntries(trip.trip_currencies.map((c) => [c.code, Number(c.rate_to_base)]));

  // When editing, show equal if the stored shares are an even split, otherwise exact amounts in the expense currency.
  const initial = useMemo(() => {
    if (!expense) return { mode: "equal" as Mode, included: members, values: {} as Record<string, string> };
    const base = Object.fromEntries(expense.expense_shares.map((s) => [s.user_id, s.share_base_minor]));
    const ids = Object.keys(base);
    const even = splitEqual(expense.amount_base_minor, ids);
    if (ids.every((id) => even[id] === base[id])) return { mode: "equal" as Mode, included: ids, values: {} };
    const inCur = splitByWeights(expense.amount_minor, base);
    return { mode: "exact" as Mode, included: ids, values: Object.fromEntries(ids.map((id) => [id, (inCur[id] / 100).toString()])) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [date, setDate] = useState(expense?.spent_on ?? new Date().toISOString().slice(0, 10));
  const [title, setTitle] = useState(expense?.title ?? "");
  const [amount, setAmount] = useState(expense ? (expense.amount_minor / 100).toString() : "");
  const [currency, setCurrency] = useState(expense?.currency ?? trip.base_currency);
  const [paidBy, setPaidBy] = useState(expense?.paid_by ?? me);
  const [mode, setMode] = useState<Mode>(initial.mode);
  const [included, setIncluded] = useState<string[]>(initial.included);
  const [values, setValues] = useState<Record<string, string>>(initial.values);
  const [busy, setBusy] = useState(false);

  const amountMinor = toMinor(amount);
  const rate = rates[currency] ?? 1;
  const totalBase = amountMinor > 0 ? toBase(amountMinor, rate) : 0;
  const num = (id: string) => parseFloat(values[id] ?? "") || 0;

  // remaining: what is still unallocated in the active mode (must reach 0)
  const { shares, remaining } = useMemo(() => {
    if (!(amountMinor > 0)) return { shares: {}, remaining: 0 };
    if (mode === "equal") return { shares: splitEqual(totalBase, included), remaining: included.length ? 0 : NaN };
    const w: Record<string, number> = {};
    for (const id of members) {
      const v = mode === "exact" ? Math.round(num(id) * 100) : num(id);
      if (v > 0) w[id] = v;
    }
    const sum = Object.values(w).reduce((s, v) => s + v, 0);
    const target = mode === "exact" ? amountMinor : 100;
    return { shares: splitByWeights(totalBase, w), remaining: Math.round((target - sum) * 100) / 100 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, included, values, amountMinor, totalBase]);

  const ok = title.trim() && amountMinor > 0 && Object.keys(shares).length > 0 && remaining === 0;

  async function save() {
    setBusy(true);
    const { error } = await supabase.rpc("save_expense", {
      p_id: expense?.id ?? null, p_trip: trip.id, p_date: date, p_title: title.trim(),
      p_currency: currency, p_amount: amountMinor, p_paid_by: paidBy, p_shares: shares,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    onSaved();
    onClose();
  }

  const toggle = (id: string) => setIncluded(included.includes(id) ? included.filter((x) => x !== id) : [...included, id]);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{expense ? "Edit expense" : "Add expense"}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label htmlFor="d">Date</Label><Input id="d" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="pb">Paid by</Label>
              <NativeSelect id="pb" value={paidBy} onChange={setPaidBy} options={members.map((id) => ({ value: id, label: names[id] ?? "?" }))} />
            </div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="t">Description</Label><Input id="t" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Dinner" /></div>
          <div className="grid grid-cols-[1fr_6rem] gap-3">
            <div className="space-y-1.5"><Label htmlFor="a">Amount</Label><Input id="a" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="num" placeholder="0.00" /></div>
            <div className="space-y-1.5"><Label htmlFor="c">Currency</Label>
              <NativeSelect id="c" value={currency} onChange={setCurrency} options={trip.trip_currencies.map((c) => c.code)} />
            </div>
          </div>
          {currency !== trip.base_currency && (
            <p className="text-xs text-muted-foreground">
              Rate: 1 {currency} = {rate} {trip.base_currency}. Counts as {money(totalBase, trip.base_currency)} in balances.
            </p>
          )}

          <div className="space-y-2">
            <Label>Split</Label>
            <div className="grid grid-cols-3 border-2 border-foreground text-sm">
              {MODES.map((m) => (
                <button key={m.id} type="button" onClick={() => setMode(m.id)} className={`head-a py-1.5 tracking-[0.06em] ${mode === m.id ? "bg-foreground text-[var(--hi)]" : "hover:bg-accent"}`}>{m.label}</button>
              ))}
            </div>
            <ul className="divide-y divide-dashed divide-foreground/40 border-2 border-foreground bg-card">
              {members.map((id) => (
                <li key={id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  {mode === "equal" ? (
                    <label className="flex flex-1 cursor-pointer items-center gap-2">
                      <input type="checkbox" checked={included.includes(id)} onChange={() => toggle(id)} className="size-4 accent-black" />
                      {names[id]}
                    </label>
                  ) : <span>{names[id]}</span>}
                  {mode === "equal" ? (
                    <span className="num text-muted-foreground">{shares[id] != null ? money(shares[id], trip.base_currency) : ""}</span>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <Input inputMode="decimal" aria-label={`${names[id]} ${mode === "exact" ? "amount" : "percent"}`} value={values[id] ?? ""} onChange={(e) => setValues({ ...values, [id]: e.target.value })} className="num h-7 w-24" placeholder="0" />
                      <span className="w-8 text-xs text-muted-foreground">{mode === "exact" ? currency : "%"}</span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {mode !== "equal" && amountMinor > 0 && (
              <p className={`text-xs ${remaining === 0 ? "pos" : "neg"}`}>
                {remaining === 0 ? "Fully allocated" : remaining > 0 ? `${mode === "exact" ? money(remaining, currency) : remaining + "%"} left to allocate` : `Over by ${mode === "exact" ? money(-remaining, currency) : -remaining + "%"}`}
              </p>
            )}
            {mode === "equal" && included.length === 0 && <p className="neg text-xs">Select at least one person.</p>}
          </div>
          <Button className="w-full" disabled={!ok || busy} onClick={save}>{busy ? "Saving" : "Save expense"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
