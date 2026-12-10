"use client";

import { chainMeta, formatAmount, formatUsd, shortAddress, type InvoiceDTO, type StatsDTO } from "@petrapay/shared";
import { ArrowRight, ArrowUpRight, Check, FileText, Plus, User, Wallet } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/components/app/auth-provider";
import { AreaChart, Sparkline } from "@/components/app/dash/charts";
import { InvoiceTable } from "@/components/app/dash/invoice-table";
import { PageHeader, Panel } from "@/components/app/dash/ui";
import { TokenIcon } from "@/components/app/token-icon";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Tabs, TabsList, TabsTrigger } from "@/components/motion/tabs";
import { useApi } from "@/hooks/use-api";
import { cn } from "@/lib/utils";

const RANGES = [
  { value: "7", label: "7D" },
  { value: "30", label: "30D" },
  { value: "90", label: "90D" },
];

const shortDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function HomePage() {
  const { me } = useAuth();
  const [range, setRange] = useState("30");
  const stats = useApi<StatsDTO>(`/stats?days=${range}`, { pollMs: 20_000, keepPrevious: true });
  const invoices = useApi<InvoiceDTO[]>("/invoices", { pollMs: 20_000 });

  if (!me) return null;
  const s = stats.data;
  const series = s?.series ?? [];
  const rangeUsd = series.reduce((sum, p) => sum + Number(p.usd), 0);
  const rangeCount = series.reduce((sum, p) => sum + p.count, 0);
  const avgUsd = rangeCount ? rangeUsd / rangeCount : 0;
  // Running totals read better than spiky daily values when payments are sparse.
  const cumulative = (values: number[]) => values.reduce<number[]>((acc, v) => [...acc, (acc[acc.length - 1] ?? 0) + v], []);
  const cumUsdc = cumulative(series.map((p) => Number(p.usd)));
  const lifetimeUsdc = Number(s?.receivedUsdc ?? 0);

  const setup = [
    { done: !!me.displayName, label: "Name your studio", href: "/dashboard/settings", icon: User },
    { done: !!me.solanaAddress, label: "Add your Solana wallet", href: "/dashboard/wallet", icon: Wallet },
    { done: (invoices.data?.length ?? 0) > 0, label: "Send your first invoice", href: "/dashboard/invoices/new", icon: FileText },
  ];
  const doneCount = setup.filter((x) => x.done).length;

  return (
    <div className="space-y-8">
      <PageHeader
        title={`${greeting()}${me.displayName ? `, ${me.displayName}` : ""}`}
        description="Here's what's landed in your wallet, in USDC on Solana."
        actions={
          <Tabs value={range} onValueChange={setRange} variant="segment">
            <TabsList>
              {RANGES.map((r) => (
                <TabsTrigger key={r.value} value={r.value}>
                  {r.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        }
      />

      {invoices.data && doneCount < setup.length ? (
        <Panel className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 pt-5">
            <div>
              <p className="text-sm font-semibold">Get set up to accept payments</p>
              <p className="text-xs text-muted-foreground">
                {doneCount} of {setup.length} complete
              </p>
            </div>
            <div className="h-1.5 w-40 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${(doneCount / setup.length) * 100}%` }} />
            </div>
          </div>
          <div className="mt-4 grid border-t border-border sm:grid-cols-3 sm:divide-x sm:divide-border">
            {setup.map((step) => (
              <Link key={step.label} href={step.href} className="group flex items-center gap-3 px-5 py-4 transition-colors hover:bg-[#fafafe]">
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full border",
                    step.done ? "border-transparent bg-[#e7f6ec] text-[#0e6b35]" : "border-border text-muted-foreground",
                  )}
                >
                  {step.done ? <Check className="size-3.5" strokeWidth={3} /> : <step.icon className="size-3.5" />}
                </span>
                <span className={cn("flex-1 text-sm", step.done ? "text-muted-foreground line-through" : "font-medium")}>{step.label}</span>
                {!step.done ? <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" /> : null}
              </Link>
            ))}
          </div>
        </Panel>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Panel>
          <div className="px-5 pt-5">
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <TokenIcon symbol="USDC" chain="sol" size={14} /> Received · last {range} days
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
              <p className="text-[32px] font-semibold tracking-[-0.03em] tabular">
                {s ? <AnimatedNumber value={rangeUsd} startOnView={false} format={(n) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} /> : "—"}
                <span className="ml-1.5 text-lg font-medium text-muted-foreground">USDC</span>
              </p>
              <p className="text-sm text-muted-foreground tabular">
                {rangeCount} payment{rangeCount === 1 ? "" : "s"}
              </p>
            </div>
          </div>
          <div className="px-3 pt-4 pb-3 sm:px-5">
            <AreaChart
              caption={`Cumulative USDC received over the last ${range} days`}
              data={series.map((p, i) => ({ label: shortDate(p.date), value: cumUsdc[i] ?? 0 }))}
              formatValue={(n) => `${formatAmount(n, 2)} USDC total`}
              formatDetail={(i) => {
                const p = series[i];
                return p && p.count ? `+${formatAmount(p.usd, 2)} USDC from ${p.count} payment${p.count === 1 ? "" : "s"}` : null;
              }}
              dimmed={stats.stale}
            />
          </div>
        </Panel>

        <div className="space-y-5">
          <div className="relative overflow-hidden rounded-2xl bg-[#0f0c2e] p-5 text-white">
            <div aria-hidden="true" className="absolute -top-20 -right-16 size-56 rounded-full bg-[radial-gradient(closest-side,rgba(106,76,255,0.55),transparent)]" />
            <div aria-hidden="true" className="absolute -bottom-24 -left-10 size-56 rounded-full bg-[radial-gradient(closest-side,rgba(245,222,176,0.18),transparent)]" />
            <p className="relative flex items-center gap-1.5 text-xs text-white/60">
              Received to date
            </p>
            <p className="relative mt-2 text-3xl font-semibold tracking-tight text-[#f5deb0] tabular">
              {s ? formatAmount(lifetimeUsdc, 2) : "—"} <span className="text-base text-white/60">USDC</span>
            </p>
            <p className="relative text-xs text-white/55 tabular">
              {s ? `${formatUsd(lifetimeUsdc)}` : " "}
              {s && Number(s.convertedUsdc) > 0 ? ` · ${formatAmount(s.convertedUsdc, 2)} USDC converted` : ""}
            </p>
            <div className="relative mt-5 flex gap-2">
              <Link href="/dashboard/withdraw" className="press inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-white text-sm font-medium text-[#110f24]">
                <ArrowUpRight className="size-4" /> Convert
              </Link>
              <Link
                href="/dashboard/invoices/new"
                className="press inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/10 text-sm font-medium text-white ring-1 ring-white/15 hover:bg-white/15"
              >
                <Plus className="size-4" /> Invoice
              </Link>
            </div>
            <p className="relative mt-4 text-[11px] leading-relaxed text-white/45">Held in your own Solana wallet. PetraPay can&apos;t move it.</p>
          </div>

          <Panel>
            <div className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Payout wallet</p>
                <Link href="/dashboard/wallet" className="text-xs font-medium text-primary hover:underline">
                  {me.solanaAddress ? "Change" : "Add"}
                </Link>
              </div>
              {me.solanaAddress ? (
                <p className="mt-2 flex items-center gap-2 font-mono text-sm" title={me.solanaAddress}>
                  <TokenIcon symbol="USDC" chain="sol" size={18} /> {shortAddress(me.solanaAddress, 6, 6)}
                </p>
              ) : (
                <p className="mt-2 text-sm font-medium text-[#9a3f00]">Not set up yet</p>
              )}
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                {me.solanaAddress
                  ? "Every payment arrives here as USDC on Solana, whatever token the customer paid with."
                  : "Add the Solana wallet you want paid in, so you can start taking payments."}
              </p>
            </div>
          </Panel>
        </div>
      </div>

      <section>
        <h2 className="text-lg font-semibold tracking-tight">Your overview</h2>
        <div className={cn("mt-4 grid gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-4", stats.stale && "opacity-50")}>
          <Metric label="Paid invoices" value={s ? String(rangeCount) : "—"} hint={`Last ${range} days`} spark={cumulative(series.map((p) => p.count))} />
          <Metric label="Volume" value={s ? formatUsd(rangeUsd) : "—"} hint="USD value at settlement" spark={cumulative(series.map((p) => Number(p.usd)))} />
          <Metric label="Average invoice" value={s ? formatUsd(avgUsd) : "—"} hint={rangeCount ? `Across ${rangeCount} payments` : "No payments yet"} />
          <Metric
            label="Outstanding"
            value={s ? formatUsd(s.openAmountUsd) : "—"}
            hint={s ? `${s.openCount} open · ${s.processingCount} processing` : ""}
            href="/dashboard/invoices"
          />
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Panel
          title="Recent invoices"
          action={
            <Link href="/dashboard/invoices" className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          }
        >
          <InvoiceTable invoices={invoices.data?.slice(0, 6) ?? null} compact />
        </Panel>

        <Panel title="How clients pay">
          <div className="p-5">
            {!s || s.paidWith.length === 0 ? (
              <p className="text-sm leading-relaxed text-muted-foreground">
                No payments yet. Once clients pay, you&apos;ll see which tokens and chains they use most.
              </p>
            ) : (
              <ul className="space-y-4">
                {s.paidWith.map((m) => {
                  const max = Number(s.paidWith[0]!.usd) || 1;
                  return (
                    <li key={`${m.symbol}-${m.chain}`}>
                      <div className="flex items-center gap-2.5 text-sm">
                        <TokenIcon symbol={m.symbol} chain={m.chain} size={24} />
                        <span className="flex-1 font-medium">
                          {m.symbol} <span className="font-normal text-muted-foreground">· {chainMeta(m.chain).name}</span>
                        </span>
                        <span className="tabular">{formatUsd(m.usd)}</span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(4, (Number(m.usd) / max) * 100)}%` }} />
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {m.count} payment{m.count === 1 ? "" : "s"}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function Metric({ label, value, hint, spark, href }: { label: string; value: string; hint: string; spark?: number[]; href?: string }) {
  const body = (
    <div className="flex h-full flex-col rounded-2xl border border-border bg-white p-5">
      <p className="flex items-center justify-between text-sm text-muted-foreground">
        {label}
        {href ? <ArrowRight className="size-3.5" /> : null}
      </p>
      <p className="mt-2 text-2xl font-semibold tracking-tight tabular">{value}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
      {spark ? (
        <div className="mt-auto pt-4">
          <Sparkline values={spark} />
        </div>
      ) : null}
    </div>
  );
  return href ? (
    <Link href={href} className="block">
      {body}
    </Link>
  ) : (
    body
  );
}
