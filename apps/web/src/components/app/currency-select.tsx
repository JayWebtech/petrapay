"use client";

import { CURRENCIES, CURRENCY_NAMES, type Currency } from "@petrapay/shared";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** The currency a merchant prices in. Customers pay any token; the merchant receives USDC. */
export function CurrencySelect({ value, onChange, disabled, className }: { value: Currency; onChange: (c: Currency) => void; disabled?: boolean; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <select
        aria-label="Currency"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as Currency)}
        className="h-9 appearance-none rounded-xl border border-border bg-white pr-8 pl-3 text-sm font-medium shadow-[0_2px_0_0_#eeedf5] outline-none focus:border-primary/50 disabled:opacity-60"
      >
        {CURRENCIES.map((c) => (
          <option key={c} value={c}>
            {c} · {CURRENCY_NAMES[c]}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}
