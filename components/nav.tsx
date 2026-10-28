"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase/client";

export function Nav() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [today, setToday] = useState("");
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setName(data.user?.user_metadata?.username ?? ""));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- set client-side to avoid a server/client date mismatch
    setToday(new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
  }, []);
  const logout = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
  };
  return (
    <header className="mx-auto w-full max-w-6xl px-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-double border-foreground py-2 text-xs uppercase tracking-[0.08em]">
        <span>{today}</span>
        <span className="flex items-center gap-3">
          {name && <span>Signed in: <b className="font-normal underline decoration-[var(--red)] decoration-2 underline-offset-4">{name}</b></span>}
          <Button variant="outline" size="sm" onClick={logout}><LogOut className="size-3.5" /> Log out</Button>
        </span>
      </div>
      <div className="border-b-[6px] border-foreground py-3 text-center">
        <Link href="/" className="head-a text-5xl leading-none sm:text-7xl">The Ledger</Link>
        <p className="head-p mt-2 text-base sm:text-xl">All the splits that are fit to settle</p>
      </div>
    </header>
  );
}
