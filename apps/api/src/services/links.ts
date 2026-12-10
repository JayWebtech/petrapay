import type { CreateLinkInput, Currency } from "@petrapay/shared";
import { prisma, type Creator } from "../db.ts";
import { badRequest } from "../lib/http.ts";
import { publicId } from "../lib/ids.ts";

/** Cents at most; USD amounts at least $1 (other currencies meet the 1 USDC minimum at payment time). */
export function checkPrecision(value: string, currency: Currency, label: string) {
  const frac = value.split(".")[1] ?? "";
  if (frac.length > 2) throw badRequest(`${label} can have at most 2 decimals`);
  if (currency === "USD" && Number(value) < 1) throw badRequest(`${label} must be at least $1.00`);
}

/** Checks amounts and fields, and returns the columns to store. Shared by create and edit. */
function linkData(creator: Creator, body: CreateLinkInput) {
  if (body.amountType === "FIXED") checkPrecision(body.amount!, body.currency, "Price");
  if (body.minAmount) checkPrecision(body.minAmount, body.currency, "Minimum");
  if (body.maxAmount) checkPrecision(body.maxAmount, body.currency, "Maximum");
  for (const p of body.presets) checkPrecision(p, body.currency, "Suggested amount");
  if (body.fields.length > 0 && !creator.boxPublicKey) {
    throw badRequest("Set up encrypted responses before collecting fields. Sign in again with your recovery phrase on this device.");
  }
  const fixed = body.amountType === "FIXED";
  return {
    title: body.title,
    description: body.description || null,
    currency: body.currency,
    amountType: body.amountType,
    amount: fixed ? body.amount! : null,
    minAmount: fixed ? null : (body.minAmount ?? null),
    maxAmount: fixed ? null : (body.maxAmount ?? null),
    presets: fixed ? [] : body.presets,
    fields: body.fields,
  };
}

/** Validates and creates a payment link. Used by the dashboard and the public API. */
export async function createPaymentLink(creator: Creator, body: CreateLinkInput) {
  const data = linkData(creator, body);
  if (!creator.solanaAddress) throw badRequest("Add your Solana wallet in Settings before creating payment links.");
  return prisma.paymentLink.create({ data: { id: publicId(), creatorId: creator.id, ...data } });
}

/**
 * Replaces a link's details. The id (and so the URL) stays the same. Checkouts already created
 * through the link keep their own amount and answers; only new payments use the changes.
 */
export async function updatePaymentLink(creator: Creator, id: string, body: CreateLinkInput) {
  const found = await prisma.paymentLink.findFirst({ where: { id, creatorId: creator.id }, select: { id: true } });
  if (!found) return null;
  return prisma.paymentLink.update({ where: { id: found.id }, data: linkData(creator, body) });
}
