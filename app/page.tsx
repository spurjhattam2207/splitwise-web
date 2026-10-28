"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Nav } from "@/components/nav";
import { RefreshButton } from "@/components/refresh-button";
import { CreateTripDialog } from "@/components/create-trip-dialog";
import { loadData, tripBalances, type Data } from "@/lib/data";
import { supabase } from "@/lib/supabase/client";
import { money } from "@/lib/utils";

export default function Dashboard() {
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [me, setMe] = useState("");
  const [loading, setLoading] = useState(true);
  const [syncedAt, setSyncedAt] = useState<Date | null>(null);
  const [code, setCode] = useState("");

  const fetchAll = useCallback(async () => {
    try {
      const [d, u] = await Promise.all([loadData(), supabase.auth.getUser()]);
      setData(d);
      setMe(u.data.user?.id ?? "");
      setSyncedAt(new Date());
    } catch (e) {
      toast.error((e as Error).message);
    }
    setLoading(false);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch; state is set after the await
  useEffect(() => { fetchAll(); }, [fetchAll]);
  const refresh = () => { setLoading(true); return fetchAll(); };

  async function join(e: React.FormEvent) {
    e.preventDefault();
    const { data: id, error } = await supabase.rpc("join_trip", { p_code: code });
    if (error) return toast.error(error.message);
    router.push(`/trips/${id}`);
  }

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8">
        <div className="sec-h">
          <h2>Your trips</h2>
          <small className="hidden sm:inline">{data ? `${data.trips.length} on file` : ""}</small>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form onSubmit={join} className="flex w-full max-w-sm gap-2">
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Invite code" className="uppercase" aria-label="Invite code" />
            <Button type="submit" variant="outline" disabled={!code.trim()}>Join trip</Button>
          </form>
          <div className="flex items-center gap-2">
            <RefreshButton onClick={refresh} loading={loading} syncedAt={syncedAt} />
            <CreateTripDialog onDone={(id) => router.push(`/trips/${id}`)} />
          </div>
        </div>

        {!data ? (
          <p className="text-sm text-muted-foreground">Loading</p>
        ) : data.trips.length === 0 ? (
          <div className="panel p-8 text-center">
            <p className="head-p text-3xl">Nothing on file</p>
            <p className="mt-2 text-sm">Open a new trip, or join one with an invite code.</p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.trips.map((t) => {
              const net = tripBalances(data, t).find((r) => r.id === me)?.net ?? 0;
              return (
                <Link key={t.id} href={`/trips/${t.id}`} className="panel block p-5 transition-transform hover:-translate-y-0.5 hover:bg-accent/40">
                  <p className="kick">{t.trip_members.length} {t.trip_members.length === 1 ? "member" : "members"}, {t.base_currency}</p>
                  <h3 className="head-p mt-1 mb-4 truncate text-3xl">{t.name}</h3>
                  <div className="flex items-end justify-between border-t-2 border-foreground pt-3">
                    <span className="text-xs uppercase tracking-wider">{net > 0 ? "You get back" : net < 0 ? "You owe" : "All settled"}</span>
                    <span className={`head-a num text-2xl ${net > 0 ? "pos" : net < 0 ? "neg" : ""}`}>{money(Math.abs(net), t.base_currency)}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
}
