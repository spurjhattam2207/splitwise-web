export { cn } from "cn"

export const CURRENCIES = ["INR", "USD", "EUR", "GBP", "THB", "AED", "SGD", "JPY", "AUD", "CAD", "CHF", "IDR", "MYR", "VND"];

// minor units -> "₹1,234.50" style string
export const money = (minor: number, code: string) =>
  new Intl.NumberFormat(code === "INR" ? "en-IN" : "en-US", { style: "currency", currency: code }).format(minor / 100);

// "12.5" -> 1250; NaN when not a positive-ish number
export const toMinor = (s: string) => Math.round(parseFloat(s) * 100);

export const usernameToEmail = (u: string) => `${u.toLowerCase()}@users.splitwise.invalid`;
