import { chargedQty, isDelivered } from "./ledger";
import { saleCost, saleRevenue } from "./profit";
import { freeOf, freeValueOf } from "./free-issues";
import type { Expense, ReturnKind, Sale } from "./types";
import { addDays, round2, weekStartISO } from "./utils";

// Day / week / month report: profit, expenses, return items and free issue for a date range.
// Same rules as the Profit page (src/lib/profit.ts): a bill counts on the day it was DELIVERED,
// its return items and free issue count that day too, and an expense counts on its own date.

export type ReportView = "day" | "week" | "month";
/** Inclusive ISO dates */
export type DateRange = { from: string; to: string };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT_MONTHS = MONTHS.map((m) => m.slice(0, 3));

function monthEnd(iso: string) {
  const [y, m] = iso.split("-").map(Number);
  return `${iso.slice(0, 8)}${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
}

/** The day, Monday–Sunday week, or calendar month a date falls in */
export function rangeFor(view: ReportView, anchor: string): DateRange {
  if (view === "day") return { from: anchor, to: anchor };
  if (view === "week") {
    const from = weekStartISO(anchor);
    return { from, to: addDays(from, 6) };
  }
  return { from: anchor.slice(0, 8) + "01", to: monthEnd(anchor) };
}

/** Move the anchor one day / week / month back (-1) or forward (1) */
export function shiftAnchor(view: ReportView, anchor: string, dir: -1 | 1): string {
  if (view === "day") return addDays(anchor, dir);
  if (view === "week") return addDays(anchor, 7 * dir);
  const [y, m] = anchor.split("-").map(Number);
  const d = new Date(y, m - 1 + dir, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

/** Every date in a range, oldest first */
export function daysIn(range: DateRange): string[] {
  const days: string[] = [];
  for (let d = range.from; d <= range.to; d = addDays(d, 1)) days.push(d);
  return days;
}

const fmt = (iso: string, withYear = true) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${SHORT_MONTHS[m - 1]}${withYear ? ` ${y}` : ""}`;
};

/** "Tue 9 Dec 2026", "8 – 14 Dec 2026", "December 2026" */
export function rangeLabel(view: ReportView, range: DateRange): string {
  if (view === "day") {
    const [y, m, d] = range.from.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  }
  if (view === "month") return `${MONTHS[Number(range.from.slice(5, 7)) - 1]} ${range.from.slice(0, 4)}`;
  const sameMonth = range.from.slice(0, 7) === range.to.slice(0, 7);
  const sameYear = range.from.slice(0, 4) === range.to.slice(0, 4);
  return `${sameMonth ? Number(range.from.slice(8)) : fmt(range.from, !sameYear)} – ${fmt(range.to)}`;
}

/** "Tue 9" for a day column */
export function dayLabel(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${new Date(y, m - 1, d).toLocaleDateString("en-GB", { weekday: "short" })} ${d}`;
}

export type ReportFigures = {
  /** Invoice value + return credit, as on the Profit page */
  sales: number;
  cost: number;
  gross: number;
  expenses: number;
  /** Gross profit − expenses */
  net: number;
  bills: number;
  units: number;
  expenseCount: number;
  returnUnits: number;
  returnValue: number;
  goodUnits: number;
  goodValue: number;
  marketUnits: number;
  marketValue: number;
  freeUnits: number;
  freeValue: number;
};

const empty = (): ReportFigures => ({
  sales: 0,
  cost: 0,
  gross: 0,
  expenses: 0,
  net: 0,
  bills: 0,
  units: 0,
  expenseCount: 0,
  returnUnits: 0,
  returnValue: 0,
  goodUnits: 0,
  goodValue: 0,
  marketUnits: 0,
  marketValue: 0,
  freeUnits: 0,
  freeValue: 0,
});

function addSale(f: ReportFigures, s: Sale) {
  f.sales += saleRevenue(s);
  f.cost += saleCost(s);
  f.bills += 1;
  for (const l of s.lines) {
    f.units += chargedQty(l);
    f.freeUnits += freeOf(l);
    f.freeValue += freeValueOf(l);
  }
  for (const r of s.returns) {
    const value = round2(r.qty * r.unitPrice);
    f.returnUnits += r.qty;
    f.returnValue += value;
    if (r.kind === "Good") {
      f.goodUnits += r.qty;
      f.goodValue += value;
    } else {
      f.marketUnits += r.qty;
      f.marketValue += value;
    }
  }
}

function finish(f: ReportFigures): ReportFigures {
  const sales = round2(f.sales);
  const cost = round2(f.cost);
  const expenses = round2(f.expenses);
  const gross = round2(sales - cost);
  return {
    ...f,
    sales,
    cost,
    gross,
    expenses,
    net: round2(gross - expenses),
    returnValue: round2(f.returnValue),
    goodValue: round2(f.goodValue),
    marketValue: round2(f.marketValue),
    freeValue: round2(f.freeValue),
  };
}

const inRange = (iso: string, r: DateRange) => !!iso && iso >= r.from && iso <= r.to;

/** Bills delivered in the range, oldest first */
export function deliveredBills(sales: Sale[], range: DateRange): Sale[] {
  return sales
    .filter((s) => isDelivered(s) && inRange(s.deliveredDate, range))
    .sort((a, b) => a.deliveredDate.localeCompare(b.deliveredDate) || a.saleNo.localeCompare(b.saleNo));
}

export function expensesIn(expenses: Expense[], range: DateRange): Expense[] {
  return expenses.filter((e) => inRange(e.date, range)).sort((a, b) => a.date.localeCompare(b.date) || a.expenseNo.localeCompare(b.expenseNo));
}

/** Figures for each day of the range, plus the range total */
export function dailyFigures(sales: Sale[], expenses: Expense[], range: DateRange): { days: { date: string; f: ReportFigures }[]; total: ReportFigures } {
  const byDay = new Map(daysIn(range).map((d) => [d, empty()]));
  const total = empty();
  for (const s of deliveredBills(sales, range)) {
    addSale(byDay.get(s.deliveredDate)!, s);
    addSale(total, s);
  }
  for (const e of expensesIn(expenses, range)) {
    const day = byDay.get(e.date)!;
    day.expenses += e.amount;
    day.expenseCount += 1;
    total.expenses += e.amount;
    total.expenseCount += 1;
  }
  return { days: [...byDay].map(([date, f]) => ({ date, f: finish(f) })), total: finish(total) };
}

/** One bill's figures (for the bills list) */
export function billFigures(sale: Sale): ReportFigures {
  const f = empty();
  addSale(f, sale);
  return finish(f);
}

export type ReturnRow = { kind: ReturnKind; sapCode: string; qty: number; value: number; bills: number };

/** Return items taken back on bills delivered in the range, per kind and item, most value first */
export function returnsByItem(sales: Sale[], range: DateRange): ReturnRow[] {
  const map = new Map<string, ReturnRow & { saleIds: Set<string> }>();
  for (const s of deliveredBills(sales, range)) {
    for (const r of s.returns) {
      const key = `${r.kind}|${r.sapCode}`;
      const row = map.get(key) ?? { kind: r.kind, sapCode: r.sapCode, qty: 0, value: 0, bills: 0, saleIds: new Set<string>() };
      row.qty += r.qty;
      row.value += r.qty * r.unitPrice;
      row.saleIds.add(s.id);
      map.set(key, row);
    }
  }
  return [...map.values()]
    .map(({ saleIds, ...r }) => ({ ...r, value: round2(r.value), bills: saleIds.size }))
    .sort((a, b) => b.value - a.value || b.qty - a.qty);
}

export type FreeRow = { sapCode: string; qty: number; value: number; bills: number };

/** Free issue given on bills delivered in the range, per item, most units first */
export function freeByItem(sales: Sale[], range: DateRange): FreeRow[] {
  const map = new Map<string, FreeRow & { saleIds: Set<string> }>();
  for (const s of deliveredBills(sales, range)) {
    for (const l of s.lines) {
      const qty = freeOf(l);
      if (qty <= 0) continue;
      const row = map.get(l.sapCode) ?? { sapCode: l.sapCode, qty: 0, value: 0, bills: 0, saleIds: new Set<string>() };
      row.qty += qty;
      row.value += freeValueOf(l);
      row.saleIds.add(s.id);
      map.set(l.sapCode, row);
    }
  }
  return [...map.values()]
    .map(({ saleIds, ...r }) => ({ ...r, value: round2(r.value), bills: saleIds.size }))
    .sort((a, b) => b.qty - a.qty || b.value - a.value);
}
