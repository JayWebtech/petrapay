"use client";

import type { PublicLinkDTO } from "@petrapay/shared";
import { CheckoutPanel } from "@/components/app/checkout/panel";
import { AmountHeading, UsdcEquivalent, invoiceUsd } from "@/components/app/checkout/utils";
import { money } from "./validate";

/** The link's card. With a payer-chosen amount, the headline mirrors what they type. */
export function LinkPanel({ link, amount }: { link: PublicLinkDTO; amount: string }) {
  return (
    <CheckoutPanel creatorName={link.creatorName}>
      <p className="text-[13px] text-muted-foreground sm:pr-28 sm:text-sm">{link.amountType === "FIXED" ? "Payment" : "Pay what you want"}</p>
      <AmountHeading currency={link.currency} amount={amount} placeholder={money(link.currency, 0)} className="mt-3 sm:mt-4" />
      <UsdcEquivalent currency={link.currency} usdc={invoiceUsd({ currency: link.currency, amount, fiatPerUsdc: link.fiatPerUsdc })} />
      <p className="mt-2 text-base leading-snug text-pretty text-foreground/80 sm:mt-3 sm:text-lg">{link.title}</p>
      {link.description ? (
        <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed whitespace-pre-line text-muted-foreground lg:line-clamp-none">{link.description}</p>
      ) : null}
    </CheckoutPanel>
  );
}
