"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Nav } from "@/components/nav";
import { RefreshButton } from "@/components/refresh-button";
import { ExpenseDialog } from "@/components/expense-dialog";
import { CurrencyDialog } from "@/components/currency-dialog";
import { SettlementsPanel } from "@/components/settlements-panel";
import { loadData, tripBalances, type Data, type ExpenseRow } from "@/lib/data";
import { settle } from "@/lib/settle";
import { supabase } from "@/lib/supabase/client";
import { money } from "@/lib/utils";

export function TripView({ id }: { id: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [me, setMe] = useState("");
  const [loading, setLoading] = useState(true);
  const [syncedAt, setSyncedAt] = useState<Date | null>(null);
  const [editing, setEditing] = useState<ExpenseRow | "new" | null>(null);

  const fetchAll = useCallback(async () => {
    try {
      const [d, u] = await Promise.all([loadData(id), supabase.auth.getUser()]);
      setData(d);
      setMe(u.data.user?.id ?? "");
      setSyncedAt(new Date());
    } catch (e) {
      toast.error((e as Error).message);
    }
    setLoading(false);
  }, [id]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch; state is set after the await
  useEffect(() => { fetchAll(); }, [fetchAll]);
  const refresh = () => { setLoading(true); return fetchAll(); };

  const trip = data?.trips[0];
  const rows = useMemo(() => (data && trip ? tripBalances(data, trip) : []), [data, trip]);
  const suggested = useMemo(() => settle(Object.fromEntries(rows.map((r) => [r.id, r.net]))), [rows]);

  async function removeExpense(e: ExpenseRow) {
    const { error } = await supabase.from("expenses").delete().eq("id", e.id);
    if (error) return toast.error(error.message);
    refresh();
  }

  if (data && !trip) {
    return (<><Nav /><main className="mx-auto max-w-5xl px-4 py-10 text-sm">Trip not found, or you are not a member. <Link className="underline" href="/">Back to trips</Link></main></>);
  }
  if (!data || !trip) return (<><Nav /><main className="mx-auto max-w-5xl px-4 py-10 text-sm text-muted-foreground">Loading</main></>);

  const names = data.names;
  const myRow = rows.find((r) => r.id === me);
  const myNet = myRow?.net ?? 0;
  const cur = trip.base_currency;
  const copy = () => navigator.clipboard.writeText(trip.invite_code).then(() => toast.success("Invite code copied"));

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8">
        <Link href="/" className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.1em] hover:text-[var(--red)]"><ArrowLeft className="size-4" /> All trips</Link>
        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <div>
            <p className="kick">Trip file, {cur}</p>
            <h1 className="head-p my-2 text-5xl sm:text-6xl">{trip.name}</h1>
            <p className="border-y-2 border-foreground py-2 text-sm">
              {trip.trip_members.map((m) => names[m.user_id]).join(", ")}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {trip.created_by === me && <CurrencyDialog trip={trip} onSaved={refresh} />}
              <RefreshButton onClick={refresh} loading={loading} syncedAt={syncedAt} />
            </div>
          </div>
          <div className="panel ink p-5">
            <p className="kick !text-[var(--hi)]">Admit your friends</p>
            <button onClick={copy} className="mt-2 flex w-full items-center justify-between gap-3 border-2 border-dashed border-[var(--paper)] px-3 py-3 text-left hover:bg-white/10" title="Copy invite code">
              <code className="head-a text-3xl tracking-[0.18em]">{trip.invite_code}</code>
              <Copy className="size-4" />
            </button>
            <p className="mt-2 text-xs opacity-80">Share this code. They paste it under Join trip on their dashboard.</p>
          </div>
        </div>

        <div className="grid grid-cols-2 border-2 border-foreground bg-card sm:grid-cols-4">
          {[
            ["Total spent", money(data.expenses.reduce((t, e) => t + e.amount_base_minor, 0), cur), ""],
            ["Your share", money(myRow?.share ?? 0, cur), ""],
            ["Your position", money(Math.abs(myNet), cur), myNet > 0 ? "pos" : myNet < 0 ? "neg" : ""],
            ["Entries", String(data.expenses.length), ""],
          ].map(([k, v, c], i) => (
            <div key={k} className={`p-3 sm:p-4 ${i % 2 ? "border-l-2 border-foreground" : ""} ${i > 1 ? "border-t-2 sm:border-t-0" : ""} ${i > 0 ? "sm:border-l-2" : ""} border-foreground`}>
              <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{k}{k === "Your position" ? (myNet > 0 ? ", owed" : myNet < 0 ? ", owing" : "") : ""}</p>
              <p className={`head-a mt-1 text-xl sm:text-3xl ${c}`}>{v}</p>
              {k === "Your share" && <p className="mt-0.5 text-[11px] text-muted-foreground">You paid {money(myRow?.paid ?? 0, cur)}</p>}
            </div>
          ))}
        </div>

        <Tabs defaultValue="expenses">
          <TabsList>
            <TabsTrigger value="expenses">Expenses</TabsTrigger>
            <TabsTrigger value="balances">Balances</TabsTrigger>
            <TabsTrigger value="settlements">Settlements</TabsTrigger>
          </TabsList>

          <TabsContent value="expenses" className="space-y-3">
            <div className="flex justify-end pt-3"><Button onClick={() => setEditing("new")}><Plus className="size-4" /> Add expense</Button></div>
            <div className="panel overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead><TableHead>Expense</TableHead><TableHead>Paid by</TableHead>
                    <TableHead className="text-right">Amount</TableHead><TableHead className="text-right">In {cur}</TableHead><TableHead>Split</TableHead><TableHead className="w-20" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.expenses.length === 0 && <TableRow><TableCell colSpan={7} className="py-6 text-center text-muted-foreground">No expenses yet.</TableCell></TableRow>}
                  {data.expenses.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{e.spent_on}</TableCell>
                      <TableCell className="font-medium">{e.title}</TableCell>
                      <TableCell>{names[e.paid_by]}</TableCell>
                      <TableCell className="num">{money(e.amount_minor, e.currency)}</TableCell>
                      <TableCell className="num text-muted-foreground">{e.currency === cur ? "" : money(e.amount_base_minor, cur)}</TableCell>
                      <TableCell className="text-muted-foreground">{e.expense_shares.length === trip.trip_members.length ? "Everyone" : `${e.expense_shares.length} people`}</TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {e.created_by === me && (<>
                          <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditing(e)}><Pencil className="size-4" /></Button>
                          <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => removeExpense(e)}><Trash2 className="size-4" /></Button>
                        </>)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          <TabsContent value="balances" className="pt-3">
            <div className="panel overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Member</TableHead><TableHead className="text-right">Paid</TableHead><TableHead className="text-right">Fair share</TableHead>
                    <TableHead className="text-right">Settled</TableHead><TableHead className="text-right">Net</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{names[r.id]}</TableCell>
                      <TableCell className="num">{money(r.paid, cur)}</TableCell>
                      <TableCell className="num">{money(r.share, cur)}</TableCell>
                      <TableCell className="num text-muted-foreground">{r.settled === 0 ? "" : money(r.settled, cur)}</TableCell>
                      <TableCell className={`num font-medium ${r.net > 0 ? "pos" : r.net < 0 ? "neg" : ""}`}>{money(r.net, cur)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Net: positive gets money back, negative still owes. Settled is payments already recorded.</p>
          </TabsContent>

          <TabsContent value="settlements" className="pt-3">
            <SettlementsPanel trip={trip} names={names} me={me} suggested={suggested} history={data.settlements} onChanged={refresh} />
          </TabsContent>
        </Tabs>
      </main>
      {editing && (
        <ExpenseDialog trip={trip} names={names} me={me} expense={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />
      )}
    </>
  );
}
