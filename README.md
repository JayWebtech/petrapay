# PetraPay (Solana edition)

**Price in your own currency. Get paid in any token. Receive USDC on Solana.**

PetraPay is a non-custodial, Stripe-style payment gateway for businesses of every size: shops and restaurants, online stores, SaaS products, freelancers and creators. Merchants get paid online and in person:

- **Online:** invoices, reusable payment links, a hosted checkout, a developer API with webhooks, and an npm pay button any website can drop in.
- **In person:** an Android **point-of-sale app** for payment terminals with a built-in printer. The cashier types the amount, the customer scans the QR with their phone and pays, and the terminal prints the receipt the moment the payment lands.

Merchants price in their own currency: naira, euros, pesos, dollars and more. The customer pays with whatever they hold (SOL, ETH, BTC, USDT and 190+ tokens on many chains), or pays USDC on Solana directly with **Solana Pay**. The merchant always receives **USDC in their own Solana wallet**. PetraPay never holds funds or keys.

Built for people new to crypto: the customer sees a normal checkout in the merchant's currency and their own, a plain-English check of the token they're about to pay with, and the exact amount before anything is sent.

| Checkout with Solana Pay | Token check before paying | Merchant dashboard |
| --- | --- | --- |
| ![Solana Pay checkout for a naira invoice](docs/screenshots/solana-pay-checkout.jpg) | ![Paying with SOL: live quote and CoinGecko liquidity check](docs/screenshots/token-check-review.jpg) | ![Invoices priced in naira](docs/screenshots/dashboard-invoices.jpg) |

## How CoinGecko API is used

CoinGecko data drives two decisions in every payment ([`apps/api/src/services/coingecko.ts`](apps/api/src/services/coingecko.ts)):

1. **Local-currency pricing.** Merchants price in USD, EUR, GBP, CAD, AUD, MYR, NGN or PHP. When a customer opens a checkout, PetraPay calls **`/simple/price?ids=usd-coin&vs_currencies=…`** to get the value of one USDC in that currency, converts the price to USDC (rounding up to the cent, so the merchant never receives less), and holds that amount on the checkout for 10 minutes so the Solana Pay QR and swap quotes don't move while the customer pays. Example: ₦95,000.00 ≈ 69.60 USDC. Payment links get the same rate for live estimates as the customer types an amount.
2. **Token checks before paying.** When a customer picks a token, the checkout calls **`/onchain/networks/{network}/tokens/{address}/pools`** (liquidity across the token's top pools), **`/onchain/networks/{network}/tokens/{address}`** (price) and, on Solana, **`/onchain/networks/solana/tokens/{address}/info`** (mint and freeze authority). The result is one sentence: "SOL has $6.5B of liquidity, plenty for this payment", or "Only $626 of SWEAT liquidity: the swap may cost more than quoted, or be refunded. A stablecoin is safer."

Responses are cached briefly (60 s for rates, 2–5 min for pools). CoinGecko is credited next to every rate and check it powers, following the [attribution guide](https://brand.coingecko.com/resources/attribution-guide).

## How Solana is used

- **Settlement in USDC on Solana.** Every payment, whatever the customer paid with, is delivered as USDC to the merchant's Solana wallet. Cross-chain payments use signed, refundable swap quotes whose destination is USDC on Solana and the merchant's wallet; PetraPay verifies each quote's signature and recipient before showing a deposit address.
- **Solana Pay with automatic detection.** Each checkout gets its own Solana Pay **reference key**. The checkout shows a Solana Pay transfer request (`solana:<merchant>?amount=…&spl-token=<USDC mint>&reference=…`) as a QR for mobile wallets, plus a one-tap button for browser wallets (Phantom, Solflare, Backpack) that builds the USDC transfer with the reference attached. The API finds the payment with `getSignaturesForAddress(reference)`, then checks with `getTransaction` that USDC actually landed in the merchant's wallet in a successful transaction and covers the amount. Each transaction can pay only one checkout. See [`apps/api/src/services/solana-pay.ts`](apps/api/src/services/solana-pay.ts).
- **Wallet connection.** Merchants can set their payout wallet by connecting it; conversions (USDC to any token) are sent from the merchant's own wallet.

## Features

- **Invoices** with line items, due dates and client details, in any supported currency, editable while unpaid.
- **Payment links** (fixed price or customer chooses), with custom form fields encrypted in the customer's browser.
- **Hosted checkout**: 190+ tokens with live quotes, or Solana Pay for USDC on Solana.
- **Point of sale**: an Android app for payment terminals with a built-in printer ([`apps/pos`](apps/pos)). The cashier types an amount in the shop's currency, the customer scans and pays, and the receipt prints.
- **Developer API and webhooks**: secret keys, a Stripe-style REST API, idempotency and signed webhooks, plus the [`petrapay`](https://www.npmjs.com/package/petrapay) npm package for a drop-in pay button.
- **Conversions**: swap USDC from your wallet to any token on any supported chain.
- **No email or password**: accounts are keys derived from a 12-word recovery phrase that stays in the browser.

## What was built from 1 December

PetraPay started in September 2026 as a Zcash payment gateway (invoices, payment links, checkout, merchant API, webhooks, POS app and npm SDK all predate December). For this hackathon, everything below is new on the [`solana`](https://github.com/JayWebtech/petrapay/tree/solana) branch:

- **Settlement moved to USDC on Solana**: merchant Solana wallet, swaps that deliver USDC on Solana, conversions from USDC, a new database migration.
- **Solana Pay**: per-checkout reference keys, the Solana Pay QR and browser-wallet payment, and on-chain detection in the API (worker sweep plus on-demand checks from the checkout page).
- **CoinGecko integration**: local-currency pricing in eight currencies with live, held rates, and token liquidity/authority checks shown to customers before they pay.
- Dashboard, checkout, POS app, docs and landing page updated for all of the above, with tests for Solana Pay detection and currency conversion.

## Run it locally

Requirements: Node.js 20.19+, pnpm 9, PostgreSQL 15+.

```bash
pnpm install
cp apps/api/.env.example apps/api/.env        # set DATABASE_URL and COINGECKO_API_KEY
cp apps/web/.env.example apps/web/.env.local
pnpm db:migrate
pnpm dev                                       # API on :4000, web on :3000
```

Open http://localhost:3000, create an account, add your Solana wallet under **Wallet**, then create an invoice priced in, say, NGN. Open its link to see the checkout: pick a token to see a live quote and CoinGecko's token check, or choose **Pay with Solana Pay** and scan with a Solana wallet.

Environment variables are documented in [`apps/api/.env.example`](apps/api/.env.example) and [`apps/web/.env.example`](apps/web/.env.example). The ones specific to this edition:

| Variable | Purpose |
| --- | --- |
| `COINGECKO_API_KEY` | CoinGecko API key (rates and token checks) |
| `COINGECKO_PLAN` | `demo` or `pro` (selects the API host and key header) |
| `SOLANA_RPC_URL` | Solana RPC used to find Solana Pay payments; use a provider URL in production |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | Solana RPC for the browser-wallet payment button |

Never commit real keys: `.env` files are git-ignored.

> The Solana edition needs **its own database**. Its migration refuses to run on a database that already holds Zcash invoices or payment links.

### Tests

```bash
DATABASE_URL="postgresql://…/petrapay_test" pnpm --filter @petrapay/api test
pnpm --filter @petrapay/shared test
```

The API suite covers wallets, Solana Pay detection (including underpayments, failed transactions and one transaction paying two checkouts), currency conversion and rate holding, settlement, payment links, the merchant API, webhooks and the POS.

## Project layout

```
apps/api          Fastify API, Prisma/PostgreSQL, background worker (swaps, Solana Pay, webhooks)
apps/web          Next.js web app: landing page, dashboard, hosted checkout, docs (/docs)
apps/pos          React Native Android point-of-sale app
packages/shared   Solana helpers (address checks, Solana Pay URIs, references), amount math, schemas, DTO types
packages/petrapay-js  The `petrapay` npm package: drop-in pay button and popup checkout
```

## Limits

- **Manual transfers can't be matched.** A Solana Pay payment must carry the checkout's reference, so the checkout offers a QR and a wallet button rather than a copyable address.
- **Rates are held for 10 minutes.** After that, a checkout's USDC amount refreshes at the current rate; Solana Pay payments within 2% of the amount shown are accepted, to absorb rate movement between scanning and paying.
- **The detection sweep polls RPC per open checkout.** Fine at hackathon scale; a high-volume deployment should use a webhook or streaming RPC feed.

## License

[MIT](LICENSE)
