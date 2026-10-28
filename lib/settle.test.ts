import { describe, expect, it } from "vitest";
import { balances, settle, splitByWeights, splitEqual, toBase } from "./settle";

const nets = (rows: { id: string; net: number }[]) => Object.fromEntries(rows.map((r) => [r.id, r.net]));

describe("splits", () => {
  it("equal split with remainder sums exactly", () => {
    const s = splitEqual(10000, ["a", "b", "c"]);
    expect(Object.values(s).reduce((x, y) => x + y, 0)).toBe(10000);
    expect(Math.max(...Object.values(s)) - Math.min(...Object.values(s))).toBe(1);
  });
  it("percent split rounds to the total", () => {
    const s = splitByWeights(1001, { a: 33.33, b: 33.33, c: 33.34 });
    expect(s.a + s.b + s.c).toBe(1001);
  });
  it("converts currency", () => {
    expect(toBase(10000, 2.45)).toBe(24500);
  });
});

describe("balances and settle", () => {
  const members = ["p1", "p2", "p3", "p4"];
  // sheet example: Person 1 pays 2500, split among all 4 (625 each) -> p1 net 1875
  const exp = [{ paidBy: "p1", shares: splitEqual(2500, members) }];

  it("matches the sheet example", () => {
    const r = balances(members, exp, []);
    expect(r.find((x) => x.id === "p1")!.net).toBe(1875);
    expect(r.reduce((s, x) => s + x.net, 0)).toBe(0);
  });
  it("uneven shares", () => {
    const r = balances(["a", "b"], [{ paidBy: "a", shares: { a: 300, b: 700 } }], []);
    expect(nets(r)).toEqual({ a: 700, b: -700 });
  });
  it("partial settlements clear the debt", () => {
    const base = [{ paidBy: "a", shares: { a: 0, b: 941 } }];
    const part1 = balances(["a", "b"], base, [{ from: "b", to: "a", amount: 523 }]);
    expect(settle(nets(part1))).toEqual([{ from: "b", to: "a", amount: 418 }]);
    const part2 = balances(["a", "b"], base, [
      { from: "b", to: "a", amount: 523 },
      { from: "b", to: "a", amount: 418 },
    ]);
    expect(settle(nets(part2))).toEqual([]);
  });
  it("settle zeroes everyone with at most n-1 transfers", () => {
    const n = { a: -500, b: -300, c: 600, d: 200 };
    const t = settle(n);
    expect(t.length).toBeLessThanOrEqual(3);
    const after: Record<string, number> = { ...n };
    for (const p of t) {
      after[p.from] += p.amount;
      after[p.to] -= p.amount;
    }
    expect(Object.values(after).every((v) => v === 0)).toBe(true);
  });
  it("empty and all-zero", () => {
    expect(settle({})).toEqual([]);
    expect(settle({ a: 0, b: 0 })).toEqual([]);
  });
});
