"use client";

import type { TokenCheckDTO } from "@petrapay/shared";
import { AlertTriangle, CheckCircle2, HelpCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const TONE = {
  deep: { icon: CheckCircle2, box: "border-emerald-200 bg-emerald-50/60", text: "text-emerald-800" },
  ok: { icon: CheckCircle2, box: "border-emerald-200 bg-emerald-50/60", text: "text-emerald-800" },
  thin: { icon: AlertTriangle, box: "border-amber-300 bg-amber-50", text: "text-amber-900" },
  unknown: { icon: HelpCircle, box: "border-border bg-[#fafafe]", text: "text-foreground/80" },
} as const;

/** CoinGecko's liquidity check for the token the customer is about to pay with, in one sentence. */
export function TokenCheck({ assetId, usdc }: { assetId: string; usdc: string | null }) {
  const [check, setCheck] = useState<{ key: string; data: TokenCheckDTO | null } | null>(null);
  const key = `${assetId}:${usdc ?? ""}`;

  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams({ assetId, amount: usdc ?? "0" });
    api<TokenCheckDTO>(`/public/token-check?${params}`)
      .then((data) => alive && setCheck({ key, data }))
      .catch(() => alive && setCheck({ key, data: null }));
    return () => {
      alive = false;
    };
  }, [assetId, usdc, key]);

  const data = check?.key === key ? check.data : undefined;
  if (data === null) return null;
  if (!data) return <div className="mt-3 h-[58px] animate-pulse rounded-2xl bg-muted/60" aria-label="Checking token" role="status" />;

  const tone = TONE[data.verdict];
  return (
    <div className={cn("mt-3 flex gap-3 rounded-2xl border p-3.5 text-sm", tone.box)} role="note">
      <tone.icon className={cn("mt-0.5 size-4 shrink-0", tone.text)} />
      <div className="min-w-0">
        <p className={cn("leading-snug", tone.text)}>{data.summary}</p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Price and liquidity data by{" "}
          <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2">
            CoinGecko
          </a>
        </p>
      </div>
    </div>
  );
}
