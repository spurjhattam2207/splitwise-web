"use client";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase/client";
import { CURRENCIES } from "@/lib/utils";
import { NativeSelect } from "@/components/native-select";

type Extra = { code: string; rate: string };

export function CreateTripDialog({ onDone }: { onDone: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [base, setBase] = useState("INR");
  const [extra, setExtra] = useState<Extra[]>([]);
  const [busy, setBusy] = useState(false);

  async function create() {
    if (!name.trim()) return toast.error("Give the trip a name");
    const rates = extra.map((x) => ({ code: x.code, rate: parseFloat(x.rate) }));
    if (rates.some((r) => !(r.rate > 0))) return toast.error("Enter a conversion rate for each extra currency");
    if (new Set([base, ...rates.map((r) => r.code)]).size !== rates.length + 1) return toast.error("Each currency can be listed once");
    setBusy(true);
    const { data, error } = await supabase.rpc("create_trip", { p_name: name.trim(), p_base: base, p_currencies: rates });
    setBusy(false);
    if (error) return toast.error(error.message);
    setOpen(false);
    setName(""); setExtra([]);
    onDone(data as string);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}><Plus className="size-4" /> New trip</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Create trip</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="tn">Trip name</Label>
            <Input id="tn" value={name} onChange={(e) => setName(e.target.value)} placeholder="Thailand, Jan 2027" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bc">Base currency</Label>
            <NativeSelect id="bc" value={base} onChange={setBase} options={CURRENCIES} />
            <p className="text-xs text-muted-foreground">Balances and settlements are always shown in this currency.</p>
          </div>
          <div className="space-y-2">
            <Label>Other currencies and conversion</Label>
            {extra.map((x, i) => (
              <div key={i} className="flex items-center gap-2">
                <NativeSelect value={x.code} onChange={(code) => setExtra(extra.map((y, j) => (j === i ? { ...y, code } : y)))} options={CURRENCIES.filter((c) => c !== base)} className="w-24" />
                <span className="text-sm text-muted-foreground whitespace-nowrap">1 {x.code} =</span>
                <Input inputMode="decimal" value={x.rate} onChange={(e) => setExtra(extra.map((y, j) => (j === i ? { ...y, rate: e.target.value } : y)))} placeholder="2.45" className="num" />
                <span className="text-sm text-muted-foreground">{base}</span>
                <Button variant="ghost" size="icon" aria-label="Remove" onClick={() => setExtra(extra.filter((_, j) => j !== i))}><X className="size-4" /></Button>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => setExtra([...extra, { code: CURRENCIES.find((c) => c !== base && !extra.some((e) => e.code === c))!, rate: "" }])}>
              <Plus className="size-4" /> Add currency
            </Button>
          </div>
          <Button className="w-full" onClick={create} disabled={busy}>{busy ? "Creating" : "Create trip"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
