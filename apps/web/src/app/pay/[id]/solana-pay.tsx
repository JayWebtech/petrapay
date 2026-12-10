"use client";

import { USDC_DECIMALS, USDC_MINT, formatMoney, toBaseUnits, type PublicInvoiceDTO } from "@petrapay/shared";
import { ExternalLink, Wallet, Zap } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";
import { CopyField } from "@/components/app/copy-button";
import { QrCode } from "@/components/app/qr";
import { StepHeader } from "@/components/app/checkout/utils";
import { useToast } from "@/components/app/toaster";
import { Loader } from "@/components/motion/loader";
import { useWalletAvailable } from "@/hooks/use-wallet";
import { api, errorMessage } from "@/lib/api";
import { payWithSolana } from "@/lib/wallets/solana";

const CHECK_EVERY_MS = 4_000;

/**
 * Paying USDC on Solana directly: a Solana Pay QR for mobile wallets, or one tap with a browser
 * wallet. The payment carries this checkout's reference key, so it's found on-chain automatically.
 */
export function SolanaPay({ invoice, onPaid, onBack }: { invoice: PublicInvoiceDTO; onPaid: (next: PublicInvoiceDTO) => void; onBack: () => void }) {
  const toast = useToast();
  const hasWallet = useWalletAvailable("solana");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const pay = invoice.solanaPay;

  // Look for the payment on-chain while this screen is open, and right after sending from a browser wallet.
  const check = async () => {
    const next = await api<PublicInvoiceDTO>(`/public/invoices/${invoice.id}/solana-pay/check`, { method: "POST" }).catch(() => null);
    if (next && next.status !== "OPEN") onPaid(next);
  };
  const tick = useEffectEvent(() => void check());
  useEffect(() => {
    if (!pay) return;
    const id = window.setInterval(() => tick(), CHECK_EVERY_MS);
    return () => window.clearInterval(id);
  }, [pay]);

  const payInBrowser = async () => {
    if (!pay) return;
    setSending(true);
    try {
      await payWithSolana({
        to: pay.recipient,
        mint: USDC_MINT,
        decimals: USDC_DECIMALS,
        amount: toBaseUnits(pay.amount, USDC_DECIMALS),
        reference: pay.reference,
      });
      setSent(true);
      void check();
    } catch (err) {
      toast.error("Payment wasn't sent", errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const local = invoice.currency !== "USD" ? ` · ${formatMoney(invoice.amount, invoice.currency)}` : "";

  return (
    <div>
      <StepHeader
        onBack={onBack}
        icon={<Zap className="size-6" />}
        title="Pay with Solana Pay"
        body="Scan with Phantom, Solflare or any Solana wallet. USDC goes straight to the merchant, and this page updates by itself."
      />

      {!pay ? (
        <p className="mt-8 rounded-3xl border border-border bg-[#fafafe] p-5 text-sm text-muted-foreground">
          Solana Pay isn&apos;t available for this checkout right now. Go back and pay with any token instead.
        </p>
      ) : (
        <>
          <div className="mt-8 flex flex-col items-center rounded-3xl border border-border bg-[#fafafe] p-6">
            <QrCode value={pay.uri} size={196} center="SOL" />
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {hasWallet ? (
                <button type="button" onClick={payInBrowser} disabled={sending || sent} className="btn-solid h-10 rounded-xl px-4 text-sm font-semibold">
                  {sending ? <Loader variant="spinner" size={14} /> : <Wallet className="size-3.5" />}
                  {sent ? "Sent, confirming…" : "Pay with my wallet"}
                </button>
              ) : null}
              <a href={pay.uri} className="btn-soft h-10 rounded-xl px-4 text-sm font-medium">
                Open in wallet app <ExternalLink className="size-3.5" />
              </a>
            </div>
          </div>
          <div className="mt-4">
            <CopyField label="Amount" value={pay.amount} display={`${Number(pay.amount).toFixed(2)} USDC${local}`} />
            {/* No copyable wallet address: a manual transfer wouldn't carry the reference, so it couldn't be matched. */}
          </div>
          <p className="mt-5 flex items-center justify-center gap-2 text-center text-xs text-muted-foreground" role="status">
            <Loader variant="dots" size={14} /> Waiting for your payment on Solana
          </p>
        </>
      )}
    </div>
  );
}
