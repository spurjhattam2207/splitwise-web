"use client";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RefreshButton({ onClick, loading, syncedAt }: { onClick: () => void; loading: boolean; syncedAt: Date | null }) {
  return (
    <div className="flex items-center gap-2">
      {syncedAt && <span className="hidden text-xs uppercase tracking-wider text-muted-foreground sm:inline">Synced {syncedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>}
      <Button variant="outline" size="sm" onClick={onClick} disabled={loading}>
        <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
      </Button>
    </div>
  );
}
