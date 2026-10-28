"use client";
import { useState } from "react";
import { ArrowRight, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import type { SettlementRow, Trip } from "@/lib/data";
import type { Payment } from "@/lib/settle";
import { supabase } from "@/lib/supabase/client";
import { money, toMinor } from "@/lib/utils";

type Draft = { from: string; to: string; amount: number };

export function SettlementsPanel({ trip, names, me, suggested, history, onChanged }: {
  trip: Trip; names: Record<string, string>; me: string; suggested: Payment[];
  history: SettlementRow[]; onChanged: () => void;
}) {
  const members = trip.trip_members.map((m) => m.user_id);
  const [draft, setDraft] = useState<Draft | null>(null);
  const cur = trip.base_currency;

  async function remove(id: string) {
    const { error } = await supabase.from("settlements").delete().eq("id", id);
    if (error) return toast.error(error.message);
    onChanged();
  }

  return (
    <div className="space-y-6">
      <section className="panel">
        <div className="flex items-center justify-between border-b-2 border-foreground px-4 py-3">
          <div>
            <h2 className="head-a text-xl">Suggested settlements</h2>
            <p className="text-xs text-muted-foreground">Fewest payments that clear everything still owed.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setDraft({ from: me, to: members.find((m) => m !== me) ?? me, amount: 0 })}>Record payment</Button>
        </div>
        {suggested.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">Everyone is settled up.</p>
        ) : (
          <ul className="divide-y divide-dashed divide-foreground/40">
            {suggested.map((p, i) => (
              <li key={i} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="flex items-center gap-2">
                  <b className="font-normal underline decoration-[var(--red)] decoration-2 underline-offset-4">{names[p.from]}</b><ArrowRight className="size-4 text-muted-foreground" /><b className="font-normal underline decoration-[var(--red)] decoration-2 underline-offset-4">{names[p.to]}</b>
                </span>
                <span className="flex items-center gap-3">
                  <span className="head-a num text-lg">{money(p.amount, cur)}</span>
                  <Button size="sm" variant="outline" onClick={() => setDraft(p)}>Record</Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <div className="border-b-2 border-foreground px-4 py-3"><h2 className="head-a text-xl">Payment history</h2></div>
        {history.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">No payments recorded yet.</p>
        ) : (
          <ul className="divide-y divide-dashed divide-foreground/40">
            {history.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p><b className="font-normal underline decoration-[var(--red)] decoration-2 underline-offset-4">{names[s.from_user]}</b> paid <b className="font-normal underline decoration-[var(--red)] decoration-2 underline-offset-4">{names[s.to_user]}</b></p>
                  <p className="truncate text-xs text-muted-foreground">{s.paid_on}{s.note ? `, ${s.note}` : ""}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="head-a num text-lg">{money(s.amount_base_minor, cur)}</span>
                  {s.created_by === me && <Button variant="ghost" size="icon" aria-label="Delete payment" onClick={() => remove(s.id)}><Trash2 className="size-4" /></Button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {draft && <RecordDialog key={`${draft.from}${draft.to}${draft.amount}`} trip={trip} names={names} me={me} draft={draft} onClose={() => setDraft(null)} onSaved={onChanged} />}
    </div>
  );
}

function RecordDialog({ trip, names, me, draft, onClose, onSaved }: {
  trip: Trip; names: Record<string, string>; me: string; draft: Draft; onClose: () => void; onSaved: () => void;
}) {
  const members = trip.trip_members.map((m) => m.user_id);
  const [from, setFrom] = useState(draft.from);
  const [to, setTo] = useState(draft.to);
  const [amount, setAmount] = useState(draft.amount ? (draft.amount / 100).toString() : "");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");
  const minor = toMinor(amount);
  const ok = minor > 0 && from !== to;
  const opts = members.map((id) => ({ value: id, label: names[id] }));

  async function save() {
    const { error } = await supabase.from("settlements").insert({ trip_id: trip.id, from_user: from, to_user: to, amount_base_minor: minor, paid_on: date, note: note.trim() || null, created_by: me });
    if (error) return toast.error(error.message);
    onSaved();
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Record payment</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label htmlFor="f">Paid by</Label><NativeSelect id="f" value={from} onChange={setFrom} options={opts} /></div>
            <div className="space-y-1.5"><Label htmlFor="to">Paid to</Label><NativeSelect id="to" value={to} onChange={setTo} options={opts} /></div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="am">Amount ({trip.base_currency})</Label>
            <Input id="am" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="num" placeholder="0.00" />
            {draft.amount > 0 && <p className="text-xs text-muted-foreground">Suggested {money(draft.amount, trip.base_currency)}. Pay less now and record the rest later if you like.</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label htmlFor="pd">Date</Label><Input id="pd" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="nt">Note</Label><Input id="nt" value={note} onChange={(e) => setNote(e.target.value)} placeholder="UPI, cash" /></div>
          </div>
          <Button className="w-full" disabled={!ok} onClick={save}>Save payment</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
