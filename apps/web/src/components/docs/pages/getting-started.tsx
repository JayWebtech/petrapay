import { Code2, Coins, Link2, Receipt, Store, Webhook, Zap } from "lucide-react";
import { API_V1 } from "@/lib/public-config";
import { A, Callout, Card, CardGroup, Code, H2, H3, List, P, Step, Steps, Table } from "../ui";

export function Introduction() {
  return (
    <>
      <P>
        PetraPay is a payment gateway for businesses, online stores and creators. You price in your own currency (US dollars, euros, naira, pesos and
        more), your customers pay with whatever they already hold (SOL, ETH, BTC, USDT and 190+ other tokens on many chains), and you receive{" "}
        <strong>USDC on Solana</strong> in your own wallet.
      </P>
      <P>PetraPay is non-custodial: payments go from the customer straight to your wallet. We never hold funds or keys.</P>

      <H2>Ways to get paid</H2>
      <CardGroup>
        <Card title="Invoices" href="/docs/invoices" icon={Receipt}>
          Bill a client for work with line items and a due date.
        </Card>
        <Card title="Payment links" href="/docs/payment-links" icon={Link2}>
          One reusable link for products, tips and donations.
        </Card>
        <Card title="Point of sale" href="/docs/point-of-sale" icon={Store}>
          In-person payments on an Android terminal, with printed receipts.
        </Card>
        <Card title="Developer API" href="/docs/api" icon={Code2}>
          Create checkouts from your own website or app.
        </Card>
      </CardGroup>

      <H2>Start here</H2>
      <CardGroup cols={3}>
        <Card title="Quickstart" href="/docs/quickstart">
          Your first paid checkout in five minutes.
        </Card>
        <Card title="Local currencies" href="/docs/currencies" icon={Coins}>
          Live CoinGecko rates and token checks.
        </Card>
        <Card title="Webhooks" href="/docs/webhooks" icon={Webhook}>
          Fulfil orders the moment they&apos;re paid.
        </Card>
      </CardGroup>

      <Callout type="tip" title="Already on Solana?">
        <Zap className="mr-1 inline size-3.5" /> Customers holding USDC on Solana pay with <strong>Solana Pay</strong>: one scan, no swap, and the
        checkout marks itself paid as soon as the transaction confirms.
      </Callout>
    </>
  );
}

export function Quickstart() {
  return (
    <>
      <P>You&apos;ll need a Solana wallet that can hold USDC, such as Phantom, Solflare or Backpack.</P>
      <Steps>
        <Step title="Create your account">
          <P>
            Open PetraPay and choose <strong>Create account</strong>. You&apos;ll get a 12-word recovery phrase: it <em>is</em> your account (there&apos;s
            no email or password), so write it down somewhere safe.
          </P>
        </Step>
        <Step title="Add your Solana wallet">
          <P>
            In <strong>Wallet</strong>, paste your Solana address or tap <strong>Use my connected wallet</strong>. Every payment arrives there as USDC.
            Use a wallet you control, not an exchange deposit address.
          </P>
        </Step>
        <Step title="Create something to pay">
          <P>
            Pick whatever fits: an <A href="/docs/invoices">invoice</A>, a <A href="/docs/payment-links">payment link</A>, a sale on your{" "}
            <A href="/docs/point-of-sale">POS terminal</A>, or a checkout from <A href="/docs/api/checkouts">the API</A>. Price it in any of the{" "}
            <A href="/docs/currencies">supported currencies</A>.
          </P>
        </Step>
        <Step title="Share it and get paid">
          <P>
            Send the link or show the QR. Your customer picks a token, sees the exact amount with fees included and a liquidity check, and pays. A few
            minutes later (seconds with Solana Pay) the USDC lands in your wallet.
          </P>
        </Step>
      </Steps>

      <H2>Integrating your website?</H2>
      <P>Create a secret key in Dashboard → Developers, then create a checkout from your server and redirect the customer to its URL:</P>
      <Code
        samples={[
          {
            label: "curl",
            code: `curl ${API_V1}/checkouts \\
  -H "Authorization: Bearer pp_sk_..." \\
  -H "Content-Type: application/json" \\
  -d '{ "currency": "EUR", "amount": "25.00", "title": "Order #1001" }'`,
          },
        ]}
      />
      <P>
        Continue with the <A href="/docs/api">API overview</A>, add a <A href="/docs/sdk">pay button</A>, or try everything without real money in{" "}
        <A href="/docs/testing">test mode</A>.
      </P>
    </>
  );
}

export function Concepts() {
  return (
    <>
      <H2>Checkouts</H2>
      <P>
        Everything a customer pays (an invoice, a payment-link purchase, a POS sale or an API checkout) is a <strong>checkout</strong>: an amount in
        one of your <A href="/docs/currencies">currencies</A>, a hosted payment page, and a status.
      </P>
      <Table
        head={["Status", "Meaning"]}
        rows={[
          ["open", "Waiting for payment."],
          ["processing", "The customer's payment arrived and is being converted to USDC."],
          ["paid", "USDC arrived in your Solana wallet."],
          ["cancelled", "Cancelled by you."],
          ["expired", "Passed its expiry without being paid (API checkouts and POS sales)."],
        ]}
      />

      <H2>Your wallet</H2>
      <P>
        You give PetraPay one Solana address. Every checkout pays it, and records which wallet it paid, so changing your wallet later doesn&apos;t
        affect checkouts already shared.
      </P>

      <H2>Two ways to pay</H2>
      <H3>Any token, through the swap network</H3>
      <P>
        When a customer picks a token, PetraPay first converts the price to USDC at the live <A href="/docs/currencies">CoinGecko rate</A>, then
        requests a <strong>signed quote</strong> from a decentralized swap network: exactly how much of their token to send, fees included, so you
        receive the exact USDC amount. PetraPay verifies the quote&apos;s signature and that it pays your wallet before showing a one-time deposit
        address.
      </P>
      <List ordered>
        <li>The customer sends their token to the one-time deposit address.</li>
        <li>Market makers swap it into USDC on Solana.</li>
        <li>USDC is delivered to your wallet. The checkout becomes paid.</li>
      </List>
      <P>
        If anything goes wrong (the wrong amount, or a quote that expired), the customer is refunded automatically to the address they gave. Funds never
        sit with PetraPay.
      </P>

      <H3>USDC on Solana, with Solana Pay</H3>
      <P>
        Customers who already hold USDC on Solana skip the swap. The checkout shows a <strong>Solana Pay</strong> QR (or a one-tap button for browser
        wallets) that sends USDC straight to your wallet. Each checkout has its own <strong>reference key</strong>, attached to the transaction, so
        PetraPay finds the payment on-chain and marks the checkout paid automatically, usually within seconds.
      </P>
      <Callout type="note">
        A transfer sent by hand, without the reference, can&apos;t be matched to a checkout. That&apos;s why the checkout shows a QR and a wallet button
        instead of a copyable address.
      </Callout>

      <H2>Your account</H2>
      <P>
        There&apos;s no email or password. Your account is a key derived from your 12-word recovery phrase and kept in your browser. Lose the phrase and
        nobody, including us, can recover the account. Your funds are always in your own wallet either way.
      </P>
      <Callout type="tip">Payment-link form answers are encrypted in the browser, so the server only stores ciphertext.</Callout>
    </>
  );
}
