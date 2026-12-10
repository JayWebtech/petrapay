import { base58 } from "@scure/base";

/** Merchants are paid in USDC on Solana. */
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const USDC_DECIMALS = 6;
/** The swap network's asset id for USDC on Solana (the settlement asset). */
export const USDC_SOLANA_ASSET_ID = "nep141:sol-5ce3bf3a31af18be40ba30f721101b4341690186.omft.near";

/** True for a base58 Solana public key (32 bytes): a wallet address, mint or reference key. */
export function isSolanaAddress(address: string): boolean {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) return false;
  try {
    return base58.decode(address).length === 32;
  } catch {
    return false;
  }
}

/**
 * A fresh Solana Pay reference key: 32 random bytes, base58. It's attached to the payment
 * transaction as a read-only account so the payment can be found on-chain by this key alone.
 */
export function newSolanaPayReference(): string {
  return base58.encode(globalThis.crypto.getRandomValues(new Uint8Array(32)));
}

/** Solana Pay transfer request for USDC (https://docs.solanapay.com/spec). */
export function solanaPayUri(p: { recipient: string; amount: string; reference: string; label?: string; message?: string }): string {
  const params = new URLSearchParams({ amount: p.amount, "spl-token": USDC_MINT, reference: p.reference });
  if (p.label) params.set("label", p.label);
  if (p.message) params.set("message", p.message);
  // URLSearchParams encodes spaces as "+"; Solana Pay wallets expect %20.
  return `solana:${p.recipient}?${params.toString().replace(/\+/g, "%20")}`;
}

export function shortAddress(address: string, head = 6, tail = 6): string {
  return address.length <= head + tail + 1 ? address : `${address.slice(0, head)}…${address.slice(-tail)}`;
}
