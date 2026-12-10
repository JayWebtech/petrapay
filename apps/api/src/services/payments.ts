import { USDC_SOLANA_ASSET_ID, fromBaseUnits, quoteDeadline, type Currency, type QuotePreviewDTO, type SwapDTO, type TokenDTO } from "@petrapay/shared";
import { prisma, type Invoice } from "../db.ts";
import { HttpError } from "../lib/http.ts";
import { usdcForAmount } from "./coingecko.ts";
import { isPastExpiry, lockUsdcDue, usdcBaseUnits } from "./invoices.ts";
import { QuoteRequest, requestQuote, requireToken, type QuoteResponse } from "./oneclick.ts";
import { createSwap, toSwapDTO } from "./swaps.ts";

/** A pending deposit address is reused if it has at least this long left before its deadline. */
const REUSE_MIN_REMAINING_MS = 15 * 60_000;

function toPreview(response: QuoteResponse): QuotePreviewDTO {
  const q = response.quote;
  return {
    amountIn: q.amountIn,
    amountInFormatted: q.amountInFormatted,
    amountInUsd: q.amountInUsd,
    minAmountIn: q.minAmountIn,
    amountOut: q.amountOut,
    amountOutFormatted: q.amountOutFormatted,
    amountOutUsd: q.amountOutUsd,
    timeEstimate: q.timeEstimate,
    confidentiality: response.quoteRequest.confidentiality ?? "public",
  };
}

async function payableToken(originAsset: string): Promise<TokenDTO> {
  if (originAsset === USDC_SOLANA_ASSET_ID) throw new HttpError(400, "Pay USDC on Solana directly with Solana Pay instead.");
  return requireToken(originAsset);
}

/** EXACT_OUTPUT quote: the payer covers fees, the merchant receives exactly `usdc` (base units) on Solana. */
async function quoteToUsdc(p: { origin: TokenDTO; usdc: bigint; recipient: string; refundTo?: string; dry: boolean }) {
  if (p.usdc < 1_000_000n) throw new HttpError(400, "The total is below the 1 USDC minimum.");
  // Dry quotes without a refund address use a placeholder Intents account; nothing is executed.
  const placeholderRefund = p.dry && !p.refundTo;
  return requestQuote({
    dry: p.dry,
    swapType: QuoteRequest.swapType.EXACT_OUTPUT,
    originAsset: p.origin.assetId,
    destinationAsset: USDC_SOLANA_ASSET_ID,
    amount: p.usdc,
    recipient: p.recipient,
    refundTo: placeholderRefund ? "intents.near" : p.refundTo!,
    refundType: placeholderRefund ? QuoteRequest.refundType.INTENTS : QuoteRequest.refundType.ORIGIN_CHAIN,
    deadline: quoteDeadline(p.origin.blockchain),
  }).catch((err: unknown) => {
    const min = err instanceof HttpError ? (err.details as { minBaseUnits?: string } | undefined)?.minBaseUnits : undefined;
    if (min) throw new HttpError(400, `Amount is below the minimum for this route (min ${fromBaseUnits(min, 6)} USDC).`);
    throw err;
  });
}

/** Non-binding quote for paying `amount` of an invoice or link, before any invoice exists. */
export async function previewPayment(p: { originAsset: string; amount: string; currency: Currency; recipient: string }): Promise<QuotePreviewDTO> {
  const origin = await payableToken(p.originAsset);
  const usdc = usdcBaseUnits(await usdcForAmount(p.amount, p.currency));
  return toPreview(await quoteToUsdc({ origin, usdc, recipient: p.recipient, dry: true }));
}

/** Dry preview or a live deposit address for paying an invoice with `originAsset`. */
export async function quoteInvoicePayment(
  invoice: Invoice,
  body: { originAsset: string; refundTo?: string; dry: boolean },
): Promise<QuotePreviewDTO | SwapDTO> {
  if (invoice.status === "PAID") throw new HttpError(409, "This invoice has already been paid.");
  if (invoice.status === "CANCELLED") throw new HttpError(409, "This invoice was cancelled by the creator.");
  if (invoice.status === "EXPIRED" || (invoice.status === "OPEN" && isPastExpiry(invoice))) throw new HttpError(409, "This checkout has expired.");
  const origin = await payableToken(body.originAsset);
  if (!body.dry && !body.refundTo) throw new HttpError(400, `Enter your ${origin.symbol} refund address`);

  if (!body.dry) {
    // Hand back the existing deposit address instead of minting a new one on every click.
    const existing = await prisma.swap.findFirst({
      where: {
        invoiceId: invoice.id,
        originAsset: origin.assetId,
        refundTo: body.refundTo!,
        status: "PENDING_DEPOSIT",
        deadline: { gt: new Date(Date.now() + REUSE_MIN_REMAINING_MS) },
      },
      orderBy: { createdAt: "desc" },
    });
    if (existing) return toSwapDTO(existing);
  }

  const usdc = usdcBaseUnits(await lockUsdcDue(invoice));
  const response = await quoteToUsdc({ origin, usdc, recipient: invoice.recipient, refundTo: body.refundTo, dry: body.dry });
  if (body.dry) return toPreview(response);

  const swap = await createSwap({ kind: "INVOICE_PAYMENT", creatorId: invoice.creatorId, invoiceId: invoice.id, swapType: "EXACT_OUTPUT", response });
  return toSwapDTO(swap);
}
