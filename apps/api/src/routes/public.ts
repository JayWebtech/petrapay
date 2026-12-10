import { depositTxSchema, isDisplayCurrency, payQuoteSchema } from "@petrapay/shared";
import type { FastifyInstance } from "fastify";
import { prisma } from "../db.ts";
import { HttpError, notFound, parseBody } from "../lib/http.ts";
import { checkToken, fiatPerUsdc } from "../services/coingecko.ts";
import { isPastExpiry, toPublicInvoiceDTO } from "../services/invoices.ts";
import { checkSolanaPay } from "../services/solana-pay.ts";
import { emitCheckoutEvent } from "../services/webhooks.ts";
import { confidentiality, getTokens, requireToken, submitDepositTx } from "../services/oneclick.ts";
import { quoteInvoicePayment } from "../services/payments.ts";
import { isTerminal, refreshSwap, toSwapDTO } from "../services/swaps.ts";
/** Payment status is refreshed from 1Click on read if the worker hasn't touched it recently. */
const STALE_MS = 4_000;

async function loadPayableInvoice(id: string) {
  const invoice = await prisma.invoice.findUnique({ where: { id }, include: { creator: true } });
  if (!invoice) throw notFound("Invoice not found");
  return invoice;
}

export async function publicRoutes(app: FastifyInstance) {
  app.get("/tokens", async (_req, reply) => {
    reply.header("Cache-Control", "public, max-age=60");
    const tokens = await getTokens();
    return tokens.filter((t) => t.priceUsd > 0);
  });

  app.get("/config", async () => ({ confidentiality: confidentiality() }));

  /**
   * CoinGecko's view of a token before a customer pays with it: liquidity (and, on Solana, mint and
   * freeze authority) in one plain sentence. `amount` is the USDC being paid, for sizing the verdict.
   */
  app.get<{ Querystring: { assetId?: string; amount?: string } }>(
    "/public/token-check",
    { config: { rateLimit: { max: 60, timeWindow: "1 minute" } } },
    async (req, reply) => {
      const token = await requireToken(String(req.query.assetId ?? ""));
      reply.header("Cache-Control", "public, max-age=120");
      return checkToken(token, Number(req.query.amount) || 0);
    },
  );

  /** CoinGecko: how much one USDC is worth in a visitor's currency, for showing prices in their money. */
  app.get<{ Params: { currency: string } }>("/public/fx/:currency", async (req, reply) => {
    const currency = req.params.currency.toUpperCase();
    if (!isDisplayCurrency(currency)) throw new HttpError(404, "Currency not supported");
    const rate = await fiatPerUsdc(currency).catch(() => null);
    if (!rate) throw new HttpError(503, "Rate unavailable");
    reply.header("Cache-Control", "public, max-age=60");
    return { currency, fiatPerUsdc: rate };
  });

  app.get<{ Params: { id: string } }>("/public/invoices/:id", async (req) => {
    const invoice = await loadPayableInvoice(req.params.id);
    return toPublicInvoiceDTO(invoice);
  });

  app.post<{ Params: { id: string } }>(
    "/public/invoices/:id/quote",
    { config: { rateLimit: { max: 40, timeWindow: "1 minute" } } },
    async (req) => {
      const body = parseBody(payQuoteSchema, req);
      const invoice = await loadPayableInvoice(req.params.id);
      return quoteInvoicePayment(invoice, body);
    },
  );

  /**
   * Test sales only (from a POS terminal in test mode): settle as if the customer paid, without funds.
   * The flag lives on the sale, set by the server when the test terminal rang it up, so a real sale
   * can never be "paid" this way however the request is made.
   */
  app.post<{ Params: { id: string } }>(
    "/public/invoices/:id/simulate",
    { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } },
    async (req) => {
      const invoice = await loadPayableInvoice(req.params.id);
      if (!invoice.testMode) throw new HttpError(403, "Only test sales can be paid with a simulated payment.");
      if (invoice.status !== "OPEN") throw new HttpError(409, "This sale isn't waiting for payment.");
      if (isPastExpiry(invoice)) throw new HttpError(409, "This checkout has expired.");
      const updated = await prisma.invoice.update({
        where: { id: invoice.id },
        data: { status: "PAID", paidAt: new Date(), receivedUsdc: invoice.amount.toString() },
        include: { creator: true },
      });
      void emitCheckoutEvent(invoice.id, "checkout.paid");
      return toPublicInvoiceDTO(updated);
    },
  );

  app.get<{ Params: { id: string; swapId: string } }>("/public/invoices/:id/payments/:swapId", async (req) => {
    let swap = await prisma.swap.findFirst({ where: { id: req.params.swapId, invoiceId: req.params.id } });
    if (!swap) throw notFound("Payment not found");
    if (!isTerminal(swap.status) && (!swap.lastCheckedAt || Date.now() - swap.lastCheckedAt.getTime() > STALE_MS)) {
      swap = await refreshSwap(swap);
    }
    const invoice = await prisma.invoice.findUniqueOrThrow({ where: { id: req.params.id }, select: { status: true } });
    return { swap: await toSwapDTO(swap), invoiceStatus: invoice.status };
  });

  app.post<{ Params: { id: string; swapId: string } }>(
    "/public/invoices/:id/payments/:swapId/deposit-tx",
    { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } },
    async (req) => {
      const { txHash } = parseBody(depositTxSchema, req);
      const swap = await prisma.swap.findFirst({ where: { id: req.params.swapId, invoiceId: req.params.id } });
      if (!swap) throw notFound("Payment not found");
      await submitDepositTx(swap.depositAddress, txHash, swap.depositMemo);
      const updated = await prisma.swap.update({ where: { id: swap.id }, data: { depositTxHash: txHash } });
      return toSwapDTO(await refreshSwap(updated));
    },
  );

  /**
   * The payer's page polls this while showing the Solana Pay QR: it looks the checkout's reference up
   * on-chain right away instead of waiting for the worker's next sweep.
   */
  app.post<{ Params: { id: string } }>(
    "/public/invoices/:id/solana-pay/check",
    { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } },
    async (req) => {
      let invoice = await loadPayableInvoice(req.params.id);
      if (await checkSolanaPay(invoice).catch(() => false)) invoice = await loadPayableInvoice(req.params.id);
      return toPublicInvoiceDTO(invoice);
    },
  );
}
