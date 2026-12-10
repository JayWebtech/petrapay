import assert from "node:assert/strict";
import { test } from "node:test";
import { USDC_MINT, isSolanaAddress, newSolanaPayReference, solanaPayUri } from "../src/solana.ts";

test("accepts real Solana public keys and rejects everything else", () => {
  assert.ok(isSolanaAddress(USDC_MINT));
  assert.ok(isSolanaAddress("11111111111111111111111111111111")); // system program
  assert.ok(!isSolanaAddress("0x833589fcd6edb6e08f4c7c32d4f71b54bda02913"));
  assert.ok(!isSolanaAddress("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGk")); // decodes to 27 bytes
  assert.ok(!isSolanaAddress("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v0")); // 0 isn't base58
  assert.ok(!isSolanaAddress(""));
});

test("references are fresh 32-byte keys", () => {
  const a = newSolanaPayReference();
  assert.ok(isSolanaAddress(a));
  assert.notEqual(a, newSolanaPayReference());
});

test("Solana Pay URI carries USDC, amount, reference and encoded labels", () => {
  const uri = solanaPayUri({ recipient: USDC_MINT, amount: "12.5", reference: "REF", label: "Corner Café", message: "Order #1" });
  assert.ok(uri.startsWith(`solana:${USDC_MINT}?`));
  const params = new URLSearchParams(uri.split("?")[1]);
  assert.equal(params.get("amount"), "12.5");
  assert.equal(params.get("spl-token"), USDC_MINT);
  assert.equal(params.get("reference"), "REF");
  assert.equal(params.get("label"), "Corner Café");
  assert.ok(!uri.includes("+"), "spaces are %20, not +");
});
