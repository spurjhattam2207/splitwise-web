import { cn } from "@/lib/utils";

// Native <select> styled like Input: accessible and good on phones, no extra component needed.
export function NativeSelect({ value, onChange, options, className, id }: {
  value: string; onChange: (v: string) => void; className?: string; id?: string;
  options: (string | { value: string; label: string })[];
}) {
  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn("h-9 w-full border-2 border-foreground bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--red)]", className)}
    >
      {options.map((o) => {
        const v = typeof o === "string" ? { value: o, label: o } : o;
        return <option key={v.value} value={v.value} className="bg-card text-foreground">{v.label}</option>;
      })}
    </select>
  );
}
