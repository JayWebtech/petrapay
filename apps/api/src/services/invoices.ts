import { newSolanaPayReference, solanaPayUri, toBaseUnits, type Currency, type InvoiceDTO, type LineItem, type PublicInvoiceDTO } from "@petrapay/shared";
import { Prisma, prisma, type Invoice, type Swap } from "../db.ts";
import { HttpError } from "../lib/http.ts";
import { publicId } from "../lib/ids.ts";
import { usdcForAmount } from "./coingecko.ts";
import { toSwapDTO } from "./swaps.ts";
import { emitCheckoutEvent } from "./webhooks.ts";

/** Rejects amounts finer than a cent. */
export function assertPrecision(value: string, _currency: Currency, label = "Amount") {
  const frac = value.split(".")[1] ?? "";
  if (frac.length > 2) throw new HttpError(400, `${label} can have at most 2 decimals`);
}

/**
 * The invoice total for these line items. USD totals must be at least $1; other currencies are
 * checked against the same 1 USDC minimum when a payment starts, at the live rate.
 */
export function invoiceTotal(lineItems: LineItem[], currency: Currency): string {
  for (const item of lineItems) assertPrecision(item.unitAmount, currency, "Unit amount");
  const amount = sumLineItems(lineItems, currency);
  if (Number(amount) <= 0) throw new HttpError(400, "The total must be greater than zero", { param: "amount" });
  if (currency === "USD" && Number(amount) < 1) throw new HttpError(400, "The total must be at least $1.00", { param: "amount" });
  return amount;
}

/** True once a checkout's expiry has passed. */
export function isPastExpiry(invoice: { expiresAt: Date | null }, now = Date.now()): boolean {
  return !!invoice.expiresAt && invoice.expiresAt.getTime() <= now;
}

export function sumLineItems(items: LineItem[], _currency: Currency): string {
  // Quantities can be fractional (e.g. 1.5 hours); scale them to 4 dp to stay in integer math.
  let total = 0n;
  for (const item of items) {
    const unit = toBaseUnits(item.unitAmount, 2);
    const qty = BigInt(Math.round(item.quantity * 10_000));
    total += (unit * qty + 5_000n) / 10_000n;
  }
  return `${total / 100n}.${(total % 100n).toString().padStart(2, "0")}`;
}

/** USDC base units (6 decimals) for a USD amount: one USDC per dollar. */
export function usdcBaseUnits(amount: { toString(): string }): bigint {
  return toBaseUnits(amount.toString(), 6);
}

/** A converted price is held this long, so the amount a payer sees doesn't change under them. */
const USDC_HOLD_MS = 10 * 60_000;

/**
 * USDC due for this checkout. USD is 1:1; other currencies convert at the CoinGecko rate, and the
 * result is held for a few minutes on the invoice so the QR and quotes stay consistent.
 */
export async function lockUsdcDue(invoice: Pick<Invoice, "id" | "currency" | "amount" | "usdcDue" | "usdcDueAt">): Promise<string> {
  if (invoice.currency === "USD") return invoice.amount.toString();
  if (invoice.usdcDue && invoice.usdcDueAt && Date.now() - invoice.usdcDueAt.getTime() < USDC_HOLD_MS) return invoice.usdcDue.toString();
  const usdcDue = await usdcForAmount(invoice.amount.toString(), invoice.currency);
  await prisma.invoice.update({ where: { id: invoice.id }, data: { usdcDue, usdcDueAt: new Date() } });
  return usdcDue;
}

/** The merchant's Solana wallet, or a 400 telling them to add one. */
export async function merchantWallet(creatorId: string): Promise<string> {
  const creator = await prisma.creator.findUnique({ where: { id: creatorId }, select: { solanaAddress: true } });
  if (!creator?.solanaAddress) throw new HttpError(400, "Add your Solana wallet in Settings before taking payments.");
  return creator.solanaAddress;
}

/** Relations every invoice DTO needs. */
export const INVOICE_INCLUDE = { swaps: true, link: { select: { id: true, title: true } } } as const;

type InvoiceWithRelations = Invoice & { swaps: Swap[]; link?: { id: string; title: string } | null };

/** Creates an invoice with the next number, paying the merchant's wallet, with its own Solana Pay reference. */
export async function createInvoice(
  creatorId: string,
  data: {
    title: string;
    description?: string | null;
    clientLabel?: string | null;
    clientName?: string | null;
    clientEmail?: string | null;
    lineItems: LineItem[];
    currency: Currency;
    amount: string;
    dueDate?: Date | null;
    linkId?: string;
    responses?: string | null;
    source?: "DASHBOARD" | "API" | "LINK" | "POS";
    posDeviceId?: string;
    testMode?: boolean;
    reference?: string | null;
    metadata?: Record<string, string> | null;
    successUrl?: string | null;
    cancelUrl?: string | null;
    expiresAt?: Date | null;
  },
) {
  const recipient = await merchantWallet(creatorId);
  return prisma.$transaction(async (tx) => {
    const { invoiceSeq } = await tx.creator.update({
      where: { id: creatorId },
      data: { invoiceSeq: { increment: 1 } },
      select: { invoiceSeq: true },
    });
    return tx.invoice.create({
      data: {
        id: publicId(),
        number: invoiceSeq,
        creatorId,
        title: data.title,
        description: data.description || null,
        clientLabel: data.clientLabel || null,
        clientName: data.clientName || null,
        clientEmail: data.clientEmail || null,
        lineItems: data.lineItems as Prisma.InputJsonValue,
        currency: data.currency,
        amount: data.amount,
        recipient,
        payReference: newSolanaPayReference(),
        dueDate: data.dueDate ?? null,
        linkId: data.linkId,
        responses: data.responses || null,
        source: data.source ?? (data.linkId ? "LINK" : "DASHBOARD"),
        reference: data.reference ?? null,
        metadata: data.metadata ?? undefined,
        successUrl: data.successUrl ?? null,
        cancelUrl: data.cancelUrl ?? null,
        expiresAt: data.expiresAt ?? null,
        posDeviceId: data.posDeviceId,
        testMode: data.testMode ?? false,
      },
      include: INVOICE_INCLUDE,
    });
  });
}

/** Cancels an open (or expired) invoice; rejects when money is already moving or has arrived. */
export async function cancelInvoice(invoice: Pick<Invoice, "id" | "status">) {
  if (invoice.status === "PAID") throw new HttpError(409, "Paid invoices can't be cancelled");
  if (invoice.status === "PROCESSING") throw new HttpError(409, "A payment is in flight. Wait for it to settle or refund.");
  if (invoice.status === "CANCELLED") throw new HttpError(409, "This invoice is already cancelled");
  const updated = await prisma.invoice.update({
    where: { id: invoice.id },
    data: { status: "CANCELLED", cancelledAt: new Date() },
    include: INVOICE_INCLUDE,
  });
  void emitCheckoutEvent(invoice.id, "checkout.cancelled");
  return updated;
}

/** Undoes createInvoice when the payment it was for couldn't start. */
export async function discardInvoice(invoice: Pick<Invoice, "id">) {
  await prisma.invoice.delete({ where: { id: invoice.id } });
}

export async function toInvoiceDTO(invoice: InvoiceWithRelations): Promise<InvoiceDTO> {
  const swaps = await Promise.all(
    [...invoice.swaps].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).map(toSwapDTO),
  );
  return {
    id: invoice.id,
    link: invoice.link ?? null,
    responses: invoice.responses,
    number: invoice.number,
    title: invoice.title,
    description: invoice.description,
    clientLabel: invoice.clientLabel,
    clientName: invoice.clientName,
    clientEmail: invoice.clientEmail,
    editedAt: invoice.editedAt?.toISOString() ?? null,
    source: invoice.source,
    testMode: invoice.testMode,
    reference: invoice.reference,
    metadata: (invoice.metadata as Record<string, string> | null) ?? null,
    expiresAt: invoice.expiresAt?.toISOString() ?? null,
    currency: invoice.currency,
    amount: invoice.amount.toString(),
    lineItems: invoice.lineItems as LineItem[],
    status: invoice.status,
    dueDate: invoice.dueDate?.toISOString() ?? null,
    paidAt: invoice.paidAt?.toISOString() ?? null,
    receivedUsdc: invoice.receivedUsdc?.toString() ?? null,
    settlementAddress: invoice.recipient,
    solanaPayTx: invoice.solanaPayTx,
    createdAt: invoice.createdAt.toISOString(),
    swaps,
  };
}

export async function toPublicInvoiceDTO(invoice: Invoice & { creator: { displayName: string | null } }): Promise<PublicInvoiceDTO> {
  const creatorName = invoice.creator.displayName ?? "A PetraPay merchant";
  const amount = invoice.amount.toString();
  let usdcDue: string | null = null;
  // Expired or settled checkouts stop offering Solana Pay.
  if (invoice.status === "OPEN" && !isPastExpiry(invoice)) {
    // No rate right now: the page still shows the price and offers again on the next refresh.
    usdcDue = await lockUsdcDue(invoice).catch(() => null);
  }
  const payable = !!usdcDue && Number(usdcDue) >= 1;
  return {
    id: invoice.id,
    number: invoice.number,
    title: invoice.title,
    description: invoice.description,
    clientName: invoice.clientName,
    clientEmail: invoice.clientEmail,
    currency: invoice.currency,
    amount,
    lineItems: invoice.lineItems as LineItem[],
    status: invoice.status,
    dueDate: invoice.dueDate?.toISOString() ?? null,
    paidAt: invoice.paidAt?.toISOString() ?? null,
    createdAt: invoice.createdAt.toISOString(),
    creatorName,
    linkId: invoice.linkId,
    testMode: invoice.testMode,
    successUrl: invoice.successUrl,
    cancelUrl: invoice.cancelUrl,
    expiresAt: invoice.expiresAt?.toISOString() ?? null,
    usdcDue,
    solanaPay:
      payable && usdcDue
        ? {
            recipient: invoice.recipient,
            amount: usdcDue,
            reference: invoice.payReference,
            uri: solanaPayUri({ recipient: invoice.recipient, amount: usdcDue, reference: invoice.payReference, label: creatorName, message: invoice.title }),
          }
        : null,
  };
}
