"use client";

import { formatMoney, type Currency, type DisplayCurrency } from "@petrapay/shared";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

/** CoinGecko: units of `currency` per USDC, or null while loading or unavailable. */
export function useFiatPerUsdc(currency: DisplayCurrency | null): number | null {
  const [rate, setRate] = useState<{ currency: string; value: number } | null>(null);
  useEffect(() => {
    if (!currency) return;
    let alive = true;
    api<{ fiatPerUsdc: number }>(`/public/fx/${currency}`)
      .then((r) => alive && setRate({ currency, value: r.fiatPerUsdc }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [currency]);
  return rate && rate.currency === currency ? rate.value : null;
}

/**
 * Under a price: what the merchant receives in USDC (when they priced in another currency) and, when
 * the visitor's own currency differs, roughly what it costs them in it. Rates by CoinGecko.
 */
export function UsdcEquivalent({ currency, usdc, viewer }: { currency: Currency; usdc: number | null; viewer: DisplayCurrency | null }) {
  const local = viewer && viewer !== currency ? viewer : null;
  const rate = useFiatPerUsdc(local);
  const localAmount = local && rate && usdc ? usdc * rate : null;
  const showUsdc = currency !== "USD";
  if (!usdc || (!showUsdc && !localAmount)) return null;

  return (
    <p className="mt-1.5 text-sm text-muted-foreground tabular">
      {showUsdc ? `≈ ${usdc.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDC` : null}
      {localAmount && local ? (
        <>
          {showUsdc ? " · " : null}
          <span className="font-medium text-foreground/70">about {formatMoney(localAmount, local)} for you</span>
        </>
      ) : null}{" "}
      · rate by{" "}
      <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="underline underline-offset-2">
        CoinGecko
      </a>
    </p>
  );
}
