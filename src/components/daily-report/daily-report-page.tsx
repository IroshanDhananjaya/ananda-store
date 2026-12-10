"use client";

import { ChevronLeft, ChevronRight, Gift, Receipt, RotateCcw, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { Card, CardHeader, FilterTabs, Figure, PageHeader, TableFooter } from "@/components/ui/layout";
import { EmptyRow, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { NetProfitChart } from "@/components/profit/net-profit-chart";
import {
  billFigures,
  dailyFigures,
  dayLabel,
  deliveredBills,
  expensesIn,
  freeByItem,
  rangeFor,
  rangeLabel,
  returnsByItem,
  shiftAnchor,
  type ReportFigures,
  type ReportView,
} from "@/lib/daily-report";
import { useAppStore, useItemMap, useShopMap } from "@/lib/store";
import { cn, formatDate, formatMoney, formatQty, todayISO } from "@/lib/utils";

const VIEWS: { value: ReportView; label: string }[] = [
  { value: "day", label: "Daily" },
  { value: "week", label: "Weekly" },
  { value: "month", label: "Monthly" },
];

const signed = (v: number) => (v < 0 ? `− ${formatMoney(-v)}` : formatMoney(v));
const money = (v: number) => (v < 0 ? <span className="text-red-600">{signed(v)}</span> : formatMoney(v));
const units = (n: number) => `${formatQty(n)} unit${n === 1 ? "" : "s"}`;

type Tone = "good" | "bad" | "amber" | "sky" | "brand";
const TONES: Record<Tone, { box: string; icon: string; value: string }> = {
  good: { box: "bg-emerald-50 ring-emerald-200", icon: "bg-emerald-600 text-white", value: "text-emerald-700" },
  bad: { box: "bg-red-50 ring-red-200", icon: "bg-red-600 text-white", value: "text-red-600" },
  amber: { box: "bg-amber-50 ring-amber-200", icon: "bg-amber-500 text-white", value: "text-amber-700" },
  sky: { box: "bg-sky-50 ring-sky-200", icon: "bg-sky-600 text-white", value: "text-sky-700" },
  brand: { box: "bg-brand-50 ring-brand-200", icon: "bg-brand-600 text-white", value: "text-brand-700" },
};

/** One of the four big headline figures */
function BigTile({ tone, icon, label, value, children }: { tone: Tone; icon: ReactNode; label: string; value: string; children?: ReactNode }) {
  const t = TONES[tone];
  return (
    <div className={cn("@container min-w-0 rounded-2xl px-5 py-4 ring-1", t.box)}>
      <div className="flex items-center gap-2.5">
        <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg [&_svg]:size-4", t.icon)}>{icon}</span>
        <p className="truncate text-sm font-semibold text-slate-700">{label}</p>
      </div>
      <Figure className={cn("mt-3", t.value)}>{value}</Figure>
      {children && <div className="mt-2 space-y-0.5 text-xs text-slate-600">{children}</div>}
    </div>
  );
}

/** A small "label … value" line inside a tile */
function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="flex justify-between gap-2">
      <span>{label}</span>
      <span className="font-medium text-slate-800 tabular-nums">{children}</span>
    </p>
  );
}

export function DailyReportPage() {
  const sales = useAppStore((s) => s.sales);
  const expenses = useAppStore((s) => s.expenses);
  const itemMap = useItemMap();
  const shopMap = useShopMap();

  const today = todayISO();
  const [view, setView] = useState<ReportView>("day");
  const [anchor, setAnchor] = useState(today);

  const range = rangeFor(view, anchor);
  const label = rangeLabel(view, range);
  // The day view shows its whole week in the chart and table, with the day picked out
  const tableRange = view === "day" ? rangeFor("week", anchor) : range;

  const { total } = dailyFigures(sales, expenses, range);
  const breakdown = dailyFigures(sales, expenses, tableRange);
  const expenseList = expensesIn(expenses, range);
  const returns = returnsByItem(sales, range);
  const free = freeByItem(sales, range);
  const bills = view === "day" ? deliveredBills(sales, range) : [];

  const isCurrent = range.from <= today && today <= range.to;
  const selectedIndex = view === "day" ? breakdown.days.findIndex((d) => d.date === anchor) : null;
  const openDay = (date: string) => {
    setView("day");
    setAnchor(date);
  };
  const itemName = (sap: string) => itemMap.get(sap)?.description ?? sap;
  const periodWord = view === "day" ? "day" : view;

  return (
    <>
      <PageHeader
        title="Daily Report"
        description="Profit, expenses, return items and free items by day, week or month. A bill counts on the day it was delivered."
        actions={<FilterTabs value={view} options={VIEWS} onChange={setView} />}
      />

      {/* Period picker */}
      <div className="mb-6 flex flex-wrap items-center gap-2 rounded-2xl bg-white px-3 py-2.5 shadow-card ring-1 ring-slate-200/60">
        <Button variant="outline" size="icon" onClick={() => setAnchor(shiftAnchor(view, anchor, -1))} aria-label={`Previous ${periodWord}`}>
          <ChevronLeft />
        </Button>
        <div className="min-w-0 flex-1 px-1 text-center sm:flex-none sm:text-left">
          <p className="text-lg font-semibold tracking-tight text-slate-900">{label}</p>
          <p className="text-xs text-slate-500">
            {view === "day" ? (anchor === today ? "Today" : formatDate(anchor)) : `${formatDate(range.from)} to ${formatDate(range.to)}`}
          </p>
        </div>
        <Button variant="outline" size="icon" onClick={() => setAnchor(shiftAnchor(view, anchor, 1))} aria-label={`Next ${periodWord}`}>
          <ChevronRight />
        </Button>
        <div className="ml-auto flex items-center gap-2">
          {!isCurrent && (
            <Button variant="secondary" size="sm" onClick={() => setAnchor(today)}>
              {view === "day" ? "Today" : view === "week" ? "This week" : "This month"}
            </Button>
          )}
          <Input
            type="date"
            value={anchor}
            onChange={(e) => e.target.value && setAnchor(e.target.value)}
            className="w-40"
            aria-label="Go to date"
          />
        </div>
      </div>

      {/* The four headline figures */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <BigTile
          tone={total.net < 0 ? "bad" : "good"}
          icon={total.net < 0 ? <TrendingDown /> : <TrendingUp />}
          label={total.net < 0 ? "Net loss" : "Net profit"}
          value={signed(total.net)}
        >
          <Line label="Gross profit">{signed(total.gross)}</Line>
          <Line label="Less expenses">{formatMoney(total.expenses)}</Line>
        </BigTile>
        <BigTile tone="amber" icon={<Receipt />} label="Expenses" value={formatMoney(total.expenses)}>
          <Line label="Entries">{total.expenseCount}</Line>
          <Line label="Share of gross profit">{total.gross > 0 ? `${((total.expenses / total.gross) * 100).toFixed(1)}%` : "—"}</Line>
        </BigTile>
        <BigTile tone="sky" icon={<RotateCcw />} label="Returns" value={formatMoney(total.returnValue)}>
          <Line label={`Good · ${units(total.goodUnits)}`}>{formatMoney(total.goodValue)}</Line>
          <Line label={`Market · ${units(total.marketUnits)}`}>{formatMoney(total.marketValue)}</Line>
        </BigTile>
        <BigTile tone="brand" icon={<Gift />} label="Free items" value={units(total.freeUnits)}>
          <Line label="Value at bill price">{formatMoney(total.freeValue)}</Line>
          <Line label="Items">{free.length}</Line>
        </BigTile>
      </div>

      {/* How the profit is made up */}
      <Card className="mt-4">
        <dl className="grid grid-cols-2 divide-slate-100 sm:grid-cols-4 sm:divide-x">
          {[
            ["Bills delivered", formatQty(total.bills), `${units(total.units)} sold`],
            ["Sales", formatMoney(total.sales), "Invoice value + return credit"],
            ["Cost of items", formatMoney(total.cost), "What they cost from Raigam"],
            ["Gross profit", signed(total.gross), total.sales > 0 ? `${((total.gross / total.sales) * 100).toFixed(1)}% margin` : "—"],
          ].map(([k, v, sub]) => (
            <div key={k} className="px-5 py-3">
              <dt className="text-[13px] text-slate-500">{k}</dt>
              <dd className={cn("mt-0.5 text-base font-semibold tabular-nums", v.startsWith("−") ? "text-red-600" : "text-slate-900")}>{v}</dd>
              <dd className="text-xs text-slate-500">{sub}</dd>
            </div>
          ))}
        </dl>
      </Card>

      {/* Day by day */}
      <Card className="mt-6">
        <CardHeader
          title={view === "day" ? `Net profit · week of ${rangeLabel("week", tableRange)}` : `Net profit by day · ${label}`}
          description="Click a day to see it on its own."
          actions={
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-[#2a78d6]" aria-hidden /> Profit
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-[#e34948]" aria-hidden /> Loss
              </span>
            </div>
          }
        />
        <div className="px-3 pt-4 pb-2 sm:px-5">
          <NetProfitChart
            data={breakdown.days.map((d) => d.f)}
            labels={breakdown.days.map((d) => (view === "month" ? String(Number(d.date.slice(8))) : dayLabel(d.date)))}
            titles={breakdown.days.map((d) => rangeLabel("day", { from: d.date, to: d.date }))}
            ariaLabel={`Net profit by day, ${label}`}
            selected={selectedIndex !== null && selectedIndex >= 0 ? selectedIndex : null}
            onSelect={(i) => i !== null && openDay(breakdown.days[i].date)}
          />
        </div>
        <Table>
          <THead>
            <tr>
              <TH>Day</TH>
              <TH className="text-right">Bills</TH>
              <TH className="text-right">Sales</TH>
              <TH className="text-right">Gross profit</TH>
              <TH className="text-right">Expenses</TH>
              <TH className="text-right">Net profit</TH>
              <TH className="text-right">Returns</TH>
              <TH className="text-right">Free items</TH>
            </tr>
          </THead>
          <TBody>
            {breakdown.days.map(({ date, f }) => {
              const empty = f.bills === 0 && f.expenseCount === 0;
              const on = view === "day" && date === anchor;
              return (
                <TR
                  key={date}
                  onClick={() => openDay(date)}
                  className={cn("cursor-pointer", on && "bg-brand-50", empty && "text-slate-400", date === today && !on && "bg-slate-50")}
                >
                  <TD className={cn("font-medium", on ? "text-brand-800" : empty ? "text-slate-400" : "text-slate-900")}>
                    {dayLabel(date)} <span className="text-xs font-normal text-slate-500">{formatDate(date)}</span>
                    {date === today && <span className="ml-1.5 rounded bg-brand-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">Today</span>}
                  </TD>
                  <TD className="text-right tabular-nums">{empty ? "—" : f.bills}</TD>
                  <TD className="text-right tabular-nums">{empty ? "—" : formatMoney(f.sales)}</TD>
                  <TD className="text-right tabular-nums">{empty ? "—" : money(f.gross)}</TD>
                  <TD className="text-right tabular-nums">{f.expenseCount ? <span className="text-amber-700">{formatMoney(f.expenses)}</span> : "—"}</TD>
                  <TD className="text-right font-semibold tabular-nums">
                    {empty ? "—" : <span className={f.net < 0 ? "text-red-600" : "text-emerald-700"}>{signed(f.net)}</span>}
                  </TD>
                  <TD className="text-right tabular-nums">
                    {f.returnUnits ? (
                      <>
                        <span className="text-sky-700">{formatMoney(f.returnValue)}</span>
                        <span className="block text-xs text-slate-500">{units(f.returnUnits)}</span>
                      </>
                    ) : (
                      "—"
                    )}
                  </TD>
                  <TD className="text-right tabular-nums">
                    {f.freeUnits ? (
                      <>
                        <span className="text-brand-700">{units(f.freeUnits)}</span>
                        <span className="block text-xs text-slate-500">{formatMoney(f.freeValue)}</span>
                      </>
                    ) : (
                      "—"
                    )}
                  </TD>
                </TR>
              );
            })}
            <TotalRow label={view === "day" ? "Week total" : `${view === "week" ? "Week" : "Month"} total`} f={breakdown.total} />
          </TBody>
        </Table>
      </Card>

      {view === "day" && (
        <Card className="mt-6">
          <CardHeader title={`Bills delivered · ${label}`} description="Profit on each bill (sales − cost of items)." />
          <Table>
            <THead>
              <tr>
                <TH>Bill</TH>
                <TH>Store</TH>
                <TH className="text-right">Sales</TH>
                <TH className="text-right">Cost</TH>
                <TH className="text-right">Profit</TH>
                <TH className="text-right">Returns</TH>
                <TH className="text-right">Free items</TH>
              </tr>
            </THead>
            <TBody>
              {bills.length === 0 && <EmptyRow colSpan={7}>No bills delivered on this day.</EmptyRow>}
              {bills.map((s) => {
                const f = billFigures(s);
                return (
                  <TR key={s.id}>
                    <TD>
                      <Link href={`/sales/${s.id}`} className="font-medium text-brand-700 hover:underline">
                        {s.saleNo}
                      </Link>
                      {s.invoiceNo && <span className="block font-mono text-xs text-slate-500">{s.invoiceNo}</span>}
                    </TD>
                    <TD className="whitespace-normal text-slate-900">{shopMap.get(s.shopId)?.shopName ?? "—"}</TD>
                    <TD className="text-right tabular-nums">{formatMoney(f.sales)}</TD>
                    <TD className="text-right tabular-nums">{formatMoney(f.cost)}</TD>
                    <TD className="text-right font-semibold tabular-nums">{money(f.gross)}</TD>
                    <TD className="text-right tabular-nums">{f.returnUnits ? formatMoney(f.returnValue) : "—"}</TD>
                    <TD className="text-right tabular-nums">{f.freeUnits ? units(f.freeUnits) : "—"}</TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </Card>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader
            title={`Expenses · ${label}`}
            actions={
              <Link href="/expenses" className="text-sm font-medium text-brand-700 hover:underline">
                Expenses
              </Link>
            }
          />
          <Table>
            <THead>
              <tr>
                {view !== "day" && <TH>Date</TH>}
                <TH>Expense</TH>
                <TH className="text-right">Amount</TH>
              </tr>
            </THead>
            <TBody>
              {expenseList.length === 0 && <EmptyRow colSpan={view === "day" ? 2 : 3}>No expenses.</EmptyRow>}
              {expenseList.map((e) => (
                <TR key={e.id}>
                  {view !== "day" && <TD className="tabular-nums">{formatDate(e.date)}</TD>}
                  <TD className="whitespace-normal">
                    <span className="block font-medium text-slate-900">{e.category}</span>
                    <span className="text-xs text-slate-500">
                      {[e.description, e.method].filter(Boolean).join(" · ")}
                    </span>
                  </TD>
                  <TD className="text-right font-semibold tabular-nums">{formatMoney(e.amount)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
          {expenseList.length > 0 && <TableFooter>Total {formatMoney(total.expenses)}</TableFooter>}
        </Card>

        <Card>
          <CardHeader
            title={`Returns · ${label}`}
            actions={
              <Link href="/returns" className="text-sm font-medium text-brand-700 hover:underline">
                Return items
              </Link>
            }
          />
          <Table>
            <THead>
              <tr>
                <TH>Item</TH>
                <TH className="text-right">Qty</TH>
                <TH className="text-right">Value</TH>
              </tr>
            </THead>
            <TBody>
              {returns.length === 0 && <EmptyRow colSpan={3}>No return items.</EmptyRow>}
              {returns.map((r) => (
                <TR key={`${r.kind}|${r.sapCode}`}>
                  <TD className="whitespace-normal">
                    <span className="block font-medium text-slate-900">{itemName(r.sapCode)}</span>
                    <span className="text-xs text-slate-500">
                      <span className={cn("font-medium", r.kind === "Good" ? "text-emerald-700" : "text-red-600")}>{r.kind}</span> ·{" "}
                      {r.bills} bill{r.bills === 1 ? "" : "s"}
                    </span>
                  </TD>
                  <TD className="text-right tabular-nums">{formatQty(r.qty)}</TD>
                  <TD className="text-right font-semibold tabular-nums">{formatMoney(r.value)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
          {returns.length > 0 && (
            <TableFooter>
              {units(total.returnUnits)} · Total {formatMoney(total.returnValue)}
            </TableFooter>
          )}
        </Card>

        <Card>
          <CardHeader
            title={`Free items · ${label}`}
            actions={
              <Link href="/free-issues" className="text-sm font-medium text-brand-700 hover:underline">
                Free issues
              </Link>
            }
          />
          <Table>
            <THead>
              <tr>
                <TH>Item</TH>
                <TH className="text-right">Qty</TH>
                <TH className="text-right">Value</TH>
              </tr>
            </THead>
            <TBody>
              {free.length === 0 && <EmptyRow colSpan={3}>No free items given.</EmptyRow>}
              {free.map((r) => (
                <TR key={r.sapCode}>
                  <TD className="whitespace-normal">
                    <span className="block font-medium text-slate-900">{itemName(r.sapCode)}</span>
                    <span className="text-xs text-slate-500">
                      <span className="font-mono">{r.sapCode}</span> · {r.bills} bill{r.bills === 1 ? "" : "s"}
                    </span>
                  </TD>
                  <TD className="text-right font-semibold tabular-nums">{formatQty(r.qty)}</TD>
                  <TD className="text-right tabular-nums">{formatMoney(r.value)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
          {free.length > 0 && (
            <TableFooter>
              {units(total.freeUnits)} · Value {formatMoney(total.freeValue)}
            </TableFooter>
          )}
        </Card>
      </div>
    </>
  );
}

function TotalRow({ label, f }: { label: string; f: ReportFigures }) {
  return (
    <tr className="border-t-2 border-slate-300 bg-slate-50 font-semibold text-slate-900">
      <TD className="text-slate-900">{label}</TD>
      <TD className="text-right tabular-nums">{f.bills}</TD>
      <TD className="text-right tabular-nums">{formatMoney(f.sales)}</TD>
      <TD className="text-right tabular-nums">{money(f.gross)}</TD>
      <TD className="text-right tabular-nums">{formatMoney(f.expenses)}</TD>
      <TD className="text-right tabular-nums">
        <span className={f.net < 0 ? "text-red-600" : "text-emerald-700"}>{signed(f.net)}</span>
      </TD>
      <TD className="text-right tabular-nums">{formatMoney(f.returnValue)}</TD>
      <TD className="text-right tabular-nums">{units(f.freeUnits)}</TD>
    </tr>
  );
}
