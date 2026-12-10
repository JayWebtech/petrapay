import { USDC_MINT, fromBaseUnits } from "@petrapay/shared";
import { prisma, type Invoice } from "../db.ts";
import { env } from "../env.ts";
import { usdcForAmount } from "./coingecko.ts";
import { usdcBaseUnits } from "./invoices.ts";
import { emitCheckoutEvent } from "./webhooks.ts";

/**
 * Direct Solana Pay payments: the payer's wallet sends USDC straight to the merchant and attaches the
 * checkout's reference key to the transaction, so the payment can be found by that key alone.
 */

type TokenBalance = { owner?: string; mint: string; uiTokenAmount: { amount: string } };
type ParsedTx = { meta: { err: unknown; preTokenBalances?: TokenBalance[]; postTokenBalances?: TokenBalance[] } | null } | null;

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(env.SOLANA_RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await res.json()) as { result?: T; error?: { message: string } };
  if (body.error) throw new Error(`Solana RPC ${method}: ${body.error.message}`);
  return body.result as T;
}

/** USDC (base units) this transaction added to `owner`'s token accounts. */
export function usdcReceived(tx: ParsedTx, owner: string): bigint {
  if (!tx?.meta || tx.meta.err) return 0n;
  const sum = (list: TokenBalance[] = []) =>
    list.filter((b) => b.owner === owner && b.mint === USDC_MINT).reduce((acc, b) => acc + BigInt(b.uiTokenAmount.amount), 0n);
  return sum(tx.meta.postTokenBalances) - sum(tx.meta.preTokenBalances);
}

/** The first confirmed transaction that carries this checkout's reference and pays the merchant enough. */
async function findPayment(
  invoice: Pick<Invoice, "payReference" | "recipient" | "amount" | "currency" | "usdcDue">,
): Promise<{ signature: string; received: bigint } | null> {
  const sigs = await rpc<{ signature: string; err: unknown }[]>("getSignaturesForAddress", [
    invoice.payReference,
    { limit: 20, commitment: "confirmed" },
  ]);
  // USD is exact. Other currencies use the USDC amount the payer was shown, less 2% for the rate
  // moving between them scanning the QR and the hold refreshing.
  const shown = invoice.currency === "USD" ? invoice.amount.toString() : (invoice.usdcDue?.toString() ?? (await usdcForAmount(invoice.amount.toString(), invoice.currency)));
  const due = invoice.currency === "USD" ? usdcBaseUnits(shown) : (usdcBaseUnits(shown) * 98n) / 100n;
  // Oldest first: the payment that arrived first is the one that counts.
  for (const { signature, err } of [...sigs].reverse()) {
    if (err) continue;
    const tx = await rpc<ParsedTx>("getTransaction", [
      signature,
      { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 0 },
    ]);
    const received = usdcReceived(tx, invoice.recipient);
    if (received >= due) return { signature, received };
  }
  return null;
}

/**
 * Looks for a Solana Pay payment on one checkout and marks it paid. Money that arrives always wins,
 * even on an expired or cancelled checkout. Returns true when it was marked paid by this call.
 */
export async function checkSolanaPay(invoice: Invoice): Promise<boolean> {
  if (invoice.status === "PAID" || invoice.solanaPayTx || invoice.testMode) return false;
  const found = await findPayment(invoice);
  if (!found) return false;
  // Guarded update: a payment is credited once, and one transaction can't pay two checkouts (solanaPayTx is unique).
  const claimed = await prisma.invoice
    .updateMany({
      where: { id: invoice.id, status: { not: "PAID" }, solanaPayTx: null },
      data: {
        status: "PAID",
        paidAt: new Date(),
        solanaPayTx: found.signature,
        receivedUsdc: fromBaseUnits(found.received, 6),
      },
    })
    .catch(() => ({ count: 0 }));
  if (claimed.count === 1) await emitCheckoutEvent(invoice.id, "checkout.paid");
  return claimed.count === 1;
}

const LOOKBACK_MS = 7 * 86_400_000;
const BATCH = 40;
let cursor = 0;

/**
 * Worker sweep: checks recent unpaid checkouts, a batch per tick, cycling through all of them.
 * shortcut: polls the RPC per checkout; move to a webhook/geyser feed if open checkouts reach the thousands.
 */
export async function sweepSolanaPay(log: { warn: (o: object, m: string) => void }) {
  const open = await prisma.invoice.findMany({
    where: {
      status: { in: ["OPEN", "EXPIRED", "CANCELLED"] },
      solanaPayTx: null,
      testMode: false,
      createdAt: { gt: new Date(Date.now() - LOOKBACK_MS) },
    },
    orderBy: { createdAt: "desc" },
    skip: cursor,
    take: BATCH,
  });
  cursor = open.length < BATCH ? 0 : cursor + BATCH;
  for (const invoice of open) {
    try {
      await checkSolanaPay(invoice);
    } catch (err) {
      log.warn({ err, invoice: invoice.id }, "solana pay check failed");
    }
  }
}
