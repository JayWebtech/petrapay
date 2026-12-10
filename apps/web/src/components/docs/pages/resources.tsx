import { A, C, Callout, Code, H2, H3, List, P, Step, Steps, Table } from "../ui";

export function Currencies() {
  return (
    <>
      <P>
        Price invoices, payment links, POS sales and API checkouts in your own currency. Customers still pay with any token, and you always receive
        USDC on Solana. Rates come from the <A href="https://www.coingecko.com/en/api">CoinGecko API</A>.
      </P>

      <H2>Supported currencies</H2>
      <Table
        head={["Code", "Currency"]}
        rows={[
          ["USD", "US dollar (1 USD = 1 USDC, no conversion)"],
          ["EUR", "Euro"],
          ["GBP", "British pound"],
          ["CAD", "Canadian dollar"],
          ["AUD", "Australian dollar"],
          ["MYR", "Malaysian ringgit"],
          ["NGN", "Nigerian naira"],
          ["PHP", "Philippine peso"],
        ]}
      />

      <H2>How the conversion works</H2>
      <Steps>
        <Step title="You price in your currency">
          <P>
            For example, an invoice for <C>₦15,000</C>. That&apos;s what your customer sees first.
          </P>
        </Step>
        <Step title="PetraPay converts at the live rate">
          <P>
            When the customer opens the checkout, PetraPay asks CoinGecko what one USDC is worth in naira and converts the price, rounding up to the cent
            so you never receive less. The result is shown next to your price: <C>10.99 USDC</C>.
          </P>
        </Step>
        <Step title="The amount is held for a few minutes">
          <P>
            The USDC amount is held for 10 minutes, so the Solana Pay QR and token quotes don&apos;t change while the customer is paying. After that it
            refreshes at the current rate.
          </P>
        </Step>
      </Steps>
      <Callout type="note">
        Totals must be worth at least 1 USDC. In USD that&apos;s checked when you create the invoice; in other currencies when the customer pays, at the
        live rate.
      </Callout>

      <H2>Token checks</H2>
      <P>
        When a customer picks a token to pay with, the checkout looks it up with CoinGecko&apos;s onchain data before they commit, and explains the result
        in one sentence:
      </P>
      <Table
        head={["Result", "What the customer sees"]}
        rows={[
          ["Deep liquidity", "Plenty of liquidity for this payment: the swap is safe."],
          ["Enough", "Liquidity comfortably covers this payment."],
          ["Thin", "A warning that the swap may cost more or be refunded, with a nudge towards a stablecoin."],
          ["Solana risk flags", "For smaller Solana tokens, whether the issuer can still mint more or freeze balances."],
        ]}
      />
    </>
  );
}

export function Fees() {
  return (
    <>
      <P>
        You receive the full amount of the checkout. The network costs of converting the customer&apos;s token into USDC are built into the quote they
        see, so there are no surprises on either side.
      </P>

      <H2>What the customer pays</H2>
      <List>
        <li>The checkout amount, converted into their token at the live rate.</li>
        <li>Swap and network fees, included in the quote. The customer sees the exact total before paying.</li>
        <li>Their own wallet&apos;s gas fee for sending the token.</li>
      </List>

      <H2>What you receive</H2>
      <P>
        Exactly the checkout&apos;s USDC amount (for other currencies, converted at the live CoinGecko rate), delivered to your Solana wallet.
      </P>

      <H3>Platform fee</H3>
      <P>
        An instance can charge a small platform fee, added to the customer&apos;s quote and shown in it. Self-hosted instances choose their own, or none.
      </P>

      <H2>Paying with Solana Pay</H2>
      <P>Customers paying USDC on Solana directly pay only the Solana network fee, a fraction of a cent.</P>

      <H2>Conversions</H2>
      <P>A conversion&apos;s quote shows exactly what you&apos;ll receive after swap and network fees.</P>
    </>
  );
}

export function SelfHosting() {
  return (
    <>
      <P>
        PetraPay is open source. You can run your own instance: a Next.js web app and a Node.js API with PostgreSQL. A common setup is the web app on
        Vercel and the API on Railway.
      </P>

      <H2>Requirements</H2>
      <List>
        <li>Node.js 20.19+ and pnpm</li>
        <li>PostgreSQL 15+</li>
        <li>An API key for the swap network (see the API&apos;s example env file)</li>
      </List>

      <H2>Deploy the API</H2>
      <Steps>
        <Step title="Create the service">
          <P>
            On Railway, create a service from the repository and add a PostgreSQL database. The repository&apos;s <C>railway.json</C> sets the build
            and start commands and a <C>/health</C> check.
          </P>
        </Step>
        <Step title="Set environment variables">
          <P>
            Copy the variables from <C>apps/api/.env.example</C>. The important ones:
          </P>
          <Table
            head={["Variable", "Purpose"]}
            rows={[
              ["DATABASE_URL", "Your PostgreSQL connection string."],
              ["APP_ORIGIN", "Your web app's URL, e.g. https://pay.example.com. Used for CORS and checkout URLs."],
              ["COOKIE_SECURE", "true in production."],
              ["APP_FEE_BPS", "Optional platform fee in basis points (0–400). Needs APP_FEE_RECIPIENT."],
              ["WORKER_ENABLED", "Runs the background worker that tracks payments, finds Solana Pay payments and delivers webhooks."],
              ["SOLANA_RPC_URL", "Solana RPC used to find Solana Pay payments. Use a provider URL in production."],
              ["COINGECKO_API_KEY", "CoinGecko API key for currency rates and token checks (COINGECKO_PLAN: demo or pro)."],
            ]}
          />
        </Step>
        <Step title="Deploy">
          <P>
            The start command applies database migrations, then starts the server. Attach a custom domain such as <C>api.example.com</C>.
          </P>
        </Step>
      </Steps>

      <H2>Deploy the web app</H2>
      <Steps>
        <Step title="Import the project">
          <P>
            On Vercel, import the repository and set the root directory to <C>apps/web</C>. Its <C>vercel.json</C> installs only what the web app needs.
          </P>
        </Step>
        <Step title="Point it at your API">
          <Table
            head={["Variable", "Purpose"]}
            rows={[
              ["API_URL", "The API's URL. The web app proxies /api/* to it."],
              ["NEXT_PUBLIC_API_ORIGIN", "The public API origin shown in these docs and the dashboard, e.g. https://api.example.com."],
              ["NEXT_PUBLIC_SOLANA_RPC_URL", "A Solana RPC for the Pay with wallet button."],
            ]}
          />
        </Step>
      </Steps>

      <H2>Run locally</H2>
      <Code
        samples={[
          {
            label: "Terminal",
            code: `pnpm install
cp apps/api/.env.example apps/api/.env   # fill it in
cp apps/web/.env.example apps/web/.env.local
pnpm --filter @petrapay/api exec prisma migrate deploy
pnpm dev`,
          },
        ]}
      />
      <Callout type="note">
        Point the POS app at your instance by building it with <C>-PPETRAPAY_API_URL=https://api.example.com</C>. See the POS app&apos;s README.
      </Callout>
    </>
  );
}

const FAQ: [string, React.ReactNode][] = [
  ["Do my customers need USDC?", "No. They pay with whatever they hold, such as SOL, ETH, BTC or USDT, from any wallet or exchange. Only you receive USDC."],
  ["Does PetraPay ever hold my money?", "No. Payments go from the customer, through the swap network or Solana Pay, straight to your own Solana wallet."],
  ["How long does a payment take?", "Usually a few minutes from when the customer sends their token, depending on their chain's confirmation time."],
  [
    "What if a customer sends the wrong amount?",
    "If the payment can't complete, it's refunded automatically to the refund address the customer gave. Nothing gets stuck with PetraPay.",
  ],
  ["Which wallets work?", "Any Solana wallet that can hold USDC, such as Phantom, Solflare, Backpack or a Ledger."],
  ["Can I price in naira or euros?", <>Yes, in eight currencies. See <A href="/docs/currencies">Local currencies</A>.</>],
  [
    "I lost my recovery phrase. Can you restore my account?",
    "No. There's no email or password to reset. Your funds are safe in your own wallet, but you'll need a new account.",
  ],
  ["Can I accept payments on my website?", <>Yes. Use the <A href="/docs/api">API</A> to create checkouts and <A href="/docs/webhooks">webhooks</A> to fulfil orders.</>],
  ["Is there a test mode?", <>Yes, for POS terminals. See <A href="/docs/testing">Testing</A>.</>],
  ["Can I issue refunds?", "Send the customer USDC from your own wallet, or use a conversion to send another token to their address."],
];

export function Faq() {
  return (
    <div className="my-6 divide-y divide-border rounded-2xl border border-border">
      {FAQ.map(([q, a]) => (
        <details key={q} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold">
            {q}
            <span className="text-xl leading-none text-muted-foreground transition-transform group-open:rotate-45">+</span>
          </summary>
          <p className="mt-2 text-[15px] leading-7 text-foreground/80">{a}</p>
        </details>
      ))}
    </div>
  );
}
