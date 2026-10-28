"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase/client";
import { usernameToEmail } from "@/lib/utils";

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const u = username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(u)) return setError("Username: 3-20 characters, letters, digits or underscore.");
    if (mode === "up" && password.length < 8) return setError("Password must be at least 8 characters.");
    setBusy(true);
    const email = usernameToEmail(u);
    const { error } =
      mode === "up"
        ? await supabase.auth.signUp({ email, password, options: { data: { username: u } } })
        : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      const m = error.message.toLowerCase();
      return setError(m.includes("already") ? "That username is taken." : m.includes("invalid login") ? "Wrong username or password." : error.message);
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 py-10 lg:grid-cols-[1.2fr_1fr]">
      <div>
        <p className="kick">Front page exclusive</p>
        <h1 className="head-p my-3 text-5xl sm:text-7xl">
          Who owes whom, <span className="bg-[linear-gradient(var(--hi),var(--hi))] bg-[length:100%_.62em] bg-[position:0_88%] bg-no-repeat px-1">in black and white</span>
        </h1>
        <p className="border-y-2 border-foreground py-3 text-lg">
          Keep one shared ledger per trip. Log expenses in any currency, split them equally or unevenly, and settle up in as few payments as possible.
        </p>
      </div>
      <div className="panel p-5">
        <div className="mb-5 grid grid-cols-2 border-2 border-foreground">
          {(["in", "up"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => { setMode(m); setError(""); }}
              className={`head-a py-2 text-sm tracking-[0.08em] ${mode === m ? "bg-foreground text-[var(--hi)]" : "hover:bg-accent"}`}
            >
              {m === "in" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="u">Username</Label>
            <Input id="u" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p">Password</Label>
            <Input id="p" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "up" ? "new-password" : "current-password"} required />
          </div>
          {mode === "up" && (
            <div className="flex gap-2 border-4 border-double border-foreground p-3 text-xs leading-relaxed">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[var(--red)]" />
              <p>
                <b className="head-a text-sm text-[var(--red)]">Correction notice. </b>
                This is a personal project. Passwords are not specially protected and there is no password recovery.
                Do not reuse a password from anywhere else: choose a random one (Chrome will suggest one in the
                password field) and save it to Google Password Manager.
              </p>
            </div>
          )}
          {error && <p className="text-sm text-[var(--red)]" role="alert">{error}</p>}
          <Button type="submit" className="h-10 w-full text-base" disabled={busy}>
            {busy ? "Please wait" : mode === "in" ? "Sign in" : "Create account"}
          </Button>
        </form>
      </div>
    </main>
  );
}
