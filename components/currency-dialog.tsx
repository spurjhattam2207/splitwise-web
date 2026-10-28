"use client";
import { useState } from "react";
import { Settings2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/native-select";
import type { Trip } from "@/lib/data";
import { supabase } from "@/lib/supabase/client";
import { CURRENCIES } from "@/lib/utils";

// Creator-only. Edits apply to expenses saved from now on; existing expenses keep the rate they were entered with.
export function CurrencyDialog({ trip, onSaved }: { trip: Trip; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [rates, setRates] = useState<Record<string, string>>({});
  const [add, setAdd] = useState("");
  const rows = trip.trip_currencies.filter((c) => c.code !== trip.base_currency);
  const unused = CURRENCIES.filter((c) => c !== trip.base_currency && !trip.trip_currencies.some((t) => t.code === c));

  async function save() {
    const list = [...rows.map((r) => ({ code: r.code, v: rates[r.code] ?? String(r.rate_to_base) })), ...(add ? [{ code: add, v: rates[add] ?? "" }] : [])]
      .map((x) => ({ trip_id: trip.id, code: x.code, rate_to_base: parseFloat(x.v) }));
    if (list.some((x) => !(x.rate_to_base > 0))) return toast.error("Enter a positive rate for every currency");
    const { error } = await supabase.from("trip_currencies").upsert(list);
    if (error) return toast.error(error.message);
    setOpen(false); setAdd(""); setRates({});
    onSaved();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}><Settings2 className="size-4" /> Currencies</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Currencies and rates</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">Rates convert into {trip.base_currency}. Changing a rate affects expenses saved from now on; existing expenses keep their original rate.</p>
          {rows.map((r) => (
            <div key={r.code} className="flex items-center gap-2 text-sm">
              <span className="w-24 text-muted-foreground">1 {r.code} =</span>
              <Input inputMode="decimal" className="num" value={rates[r.code] ?? String(r.rate_to_base)} onChange={(e) => setRates({ ...rates, [r.code]: e.target.value })} />
              <span className="text-muted-foreground">{trip.base_currency}</span>
            </div>
          ))}
          {unused.length > 0 && (
            <div className="flex items-center gap-2 text-sm">
              <NativeSelect value={add} onChange={setAdd} options={[{ value: "", label: "Add currency" }, ...unused]} className="w-32" />
              {add && <>
                <span className="text-muted-foreground">=</span>
                <Input inputMode="decimal" className="num" placeholder="rate" value={rates[add] ?? ""} onChange={(e) => setRates({ ...rates, [add]: e.target.value })} />
                <span className="text-muted-foreground">{trip.base_currency}</span>
              </>}
            </div>
          )}
          <Button className="w-full" onClick={save}>Save rates</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
