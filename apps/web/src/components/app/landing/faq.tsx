"use client";

import { BouncyAccordion } from "@/components/motion/bouncy-accordion";

const ITEMS = [
  {
    id: "custody",
    title: "Does PetraPay ever hold my money?",
    description:
      "No. Each checkout requests a signed quote with a one-time deposit address from a decentralized swap network. Your client's funds go from their wallet to that address, solvers swap them, and USDC is delivered straight to your Solana wallet. Solana Pay payments go directly from your client's wallet to yours. PetraPay only coordinates and tracks status.",
  },
  {
    id: "wallet",
    title: "Which wallet do I need?",
    description:
      "Any Solana wallet that can hold USDC: Phantom, Solflare, Backpack or a Ledger. Paste its address in Settings and every payment arrives there. Don't use an exchange deposit address.",
  },
  {
    id: "visible",
    title: "Can I price in my own currency?",
    description:
      "Yes. Price invoices, payment links and POS sales in USD, EUR, GBP, CAD, AUD, MYR, NGN or PHP. When a customer pays, PetraPay converts the price to USDC at the live CoinGecko rate and holds it for a few minutes, so the amount they see doesn't change under them.",
  },
  {
    id: "account",
    title: "Why no email or password?",
    description:
      "Your account is an ed25519 key derived from a 12-word recovery phrase that never leaves your browser. There's nothing to leak, and signing in on a new device just takes the phrase.",
  },
  {
    id: "withdraw",
    title: "Can I convert my USDC?",
    description:
      "Yes. From the dashboard, choose a token and chain, enter where it should go, and send USDC from your wallet. The same swap network converts it, with refunds going back to your wallet if anything fails.",
  },
  {
    id: "fees",
    title: "What does it cost?",
    description:
      "Network and solver fees are baked into the quote your client sees before paying. You receive the exact USDC amount for the invoice. Before your client pays with a token, PetraPay checks its liquidity with CoinGecko and warns them if the swap could slip.",
  },
];

export function Faq() {
  return <BouncyAccordion items={ITEMS} />;
}
