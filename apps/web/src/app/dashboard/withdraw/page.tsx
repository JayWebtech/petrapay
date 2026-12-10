"use client";

import { USDC_SOLANA_ASSET_ID, chainMeta, formatAmount, formatUsd, shortAddress, type QuotePreviewDTO, type SwapDTO, type TokenDTO } from "@petrapay/shared";
import { ArrowDown, ArrowLeft, ArrowRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/app/dash/ui";
import { useAuth } from "@/components/app/auth-provider";
import { FieldLabel, TextField, fieldClass } from "@/components/app/field";
import { useToast } from "@/components/app/toaster";
import { TokenIcon } from "@/components/app/token-icon";
import { TokenSelector } from "@/components/app/token-selector";
import { Loader } from "@/components/motion/loader";
import { useTokens } from "@/hooks/use-tokens";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";

export default function WithdrawPage() {
  const toast = useToast();
  const router = useRouter();
  const { tokens } = useTokens();
  const { me } = useAuth();

  const [token, setToken] = useState<TokenDTO | null>(null);
  const [amount, setAmount] = useState("");
  const [recipient, setRecipient] = useState("");
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [quote, setQuote] = useState<{ key: string; preview?: QuotePreviewDTO; error?: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const chainName = token ? chainMeta(token.blockchain).name : null;

  const ready = !!token && Number(amount) > 0 && recipient.trim().length > 3;
  const quoteKey = ready ? [token.assetId, amount, recipient.trim()].join("|") : null;

  // Debounced dry quote whenever inputs change. Results are tagged with the inputs they belong to.
  useEffect(() => {
    if (!quoteKey || !token) return;
    const ctrl = new AbortController();
    const t = window.setTimeout(async () => {
      try {
        const q = await api<QuotePreviewDTO>("/withdrawals/quote", {
          body: { destinationAsset: token.assetId, recipient: recipient.trim(), amountUsdc: amount, dry: true },
          signal: ctrl.signal,
        });
        setQuote({ key: quoteKey, preview: q });
      } catch (err) {
        if (!ctrl.signal.aborted) setQuote({ key: quoteKey, error: errorMessage(err) });
      }
    }, 450);
    return () => {
      ctrl.abort();
      window.clearTimeout(t);
    };
  }, [quoteKey, token, amount, recipient]);

  const currentQuote = quote && quote.key === quoteKey ? quote : null;
  const preview = currentQuote?.preview ?? null;
  const previewError = currentQuote?.error ?? null;
  const previewing = !!quoteKey && !currentQuote;

  const create = async () => {
    if (!token) return;
    setSubmitting(true);
    try {
      const swap = await api<SwapDTO>("/withdrawals/quote", {
        body: { destinationAsset: token.assetId, recipient: recipient.trim(), amountUsdc: amount, dry: false },
      });
      router.push(`/dashboard/withdrawals/${swap.id}`);
    } catch (err) {
      toast.error("Couldn't start conversion", errorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <Link href="/dashboard/withdrawals" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="size-4" /> Conversions
      </Link>
      <PageHeader title="Convert USDC" description="Swap USDC from your own Solana wallet to any token on any supported chain. PetraPay never holds funds." />

      <div className="max-w-xl space-y-6 rounded-2xl border border-border bg-white p-5 shadow-[0_1px_2px_rgba(17,15,36,0.04)] sm:p-6">
        <div>
          <FieldLabel htmlFor="amount">You send</FieldLabel>
          <div className="rounded-2xl border border-border bg-white px-4 py-3 shadow-[0_2px_0_0_#eeedf5] transition-[border-color,box-shadow] focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-primary/10">
            <div className="flex items-center gap-3">
              <input
                id="amount"
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
                className="min-w-0 flex-1 bg-transparent text-3xl font-semibold tracking-tight outline-none tabular placeholder:text-muted-foreground/40"
              />
              <span className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-sm font-medium">
                <TokenIcon symbol="USDC" chain="sol" size={20} /> USDC
              </span>
            </div>
            <p className="mt-1 flex items-center justify-between text-xs text-muted-foreground tabular">
              <span>{Number(amount) > 0 ? `≈ ${formatUsd(amount)}` : "Amount in USDC"}</span>
              <span>from your Solana wallet</span>
            </p>
          </div>
        </div>

        <div className="-my-3 flex justify-center">
          <span className="grid size-8 place-items-center rounded-full border border-border bg-white text-muted-foreground">
            <ArrowDown className="size-4" />
          </span>
        </div>

        <div>
          <FieldLabel>You receive</FieldLabel>
          <button
            type="button"
            disabled={!tokens}
            onClick={() => setSelectorOpen(true)}
            className={cn(fieldClass, "flex h-14 items-center justify-between text-left hover:border-[#d6d3e6]")}
          >
            {token ? (
              <span className="flex items-center gap-3">
                <TokenIcon symbol={token.symbol} chain={token.blockchain} size={30} />
                <span>
                  <span className="block text-[15px] font-semibold">{token.symbol}</span>
                  <span className="block text-xs text-muted-foreground">on {chainName}</span>
                </span>
              </span>
            ) : (
              <span className="text-muted-foreground/70">{tokens ? "Choose a token and chain" : "Loading tokens…"}</span>
            )}
            <ChevronDown className="size-4 text-muted-foreground" />
          </button>
          <TokenSelector
            open={selectorOpen}
            onClose={() => setSelectorOpen(false)}
            tokens={tokens ?? []}
            exclude={[USDC_SOLANA_ASSET_ID]}
            selectedId={token?.assetId}
            onSelect={setToken}
            title="You receive"
            estimate={(t) => {
              const usdc = Number(amount);
              if (!(usdc > 0) || !(t.priceUsd > 0)) return null;
              const n = usdc / t.priceUsd;
              return `≈ ${n.toLocaleString("en-US", { maximumFractionDigits: n >= 1 ? 2 : 6 })} ${t.symbol}`;
            }}
          />
        </div>

        <TextField
          label="Recipient address"
          mono
          placeholder={token ? chainMeta(token.blockchain).addressHint : "Choose a token first"}
          value={recipient}
          onChange={(v) => setRecipient(v.trim())}
          disabled={!token}
          spellCheck={false}
          autoComplete="off"
          hint={token ? `The ${chainName} address that receives the ${token.symbol}. Double-check it: transfers can't be reversed.` : undefined}
        />

        <p className="text-xs text-muted-foreground">
          If the swap can&apos;t complete, your USDC comes back to your wallet
          {me?.solanaAddress ? <span className="font-mono"> {shortAddress(me.solanaAddress, 4, 4)}</span> : null}.
        </p>

        <div className="rounded-2xl border border-border bg-[#fafafe] p-4 text-sm">
          {previewing ? (
            <div className="space-y-2.5" role="status" aria-label="Fetching quote">
              <div className="flex justify-between">
                <span className="h-3 w-20 animate-pulse rounded-full bg-muted" />
                <span className="h-4 w-32 animate-pulse rounded-full bg-muted" />
              </div>
              <div className="flex justify-between">
                <span className="h-3 w-12 animate-pulse rounded-full bg-muted" />
                <span className="h-3 w-16 animate-pulse rounded-full bg-muted" />
              </div>
              <div className="flex justify-between">
                <span className="h-3 w-24 animate-pulse rounded-full bg-muted" />
                <span className="h-3 w-14 animate-pulse rounded-full bg-muted" />
              </div>
            </div>
          ) : previewError ? (
            <p className="text-destructive">{previewError}</p>
          ) : preview && token ? (
            <div className="space-y-2">
              <Row label="You receive" value={`${formatAmount(preview.amountOutFormatted, 6)} ${token.symbol}`} strong />
              <Row label="Value" value={formatUsd(preview.amountOutUsd)} />
              <Row label="Estimated time" value={`~${Math.max(1, Math.round(preview.timeEstimate / 60))} min`} />
            </div>
          ) : (
            <p className="text-muted-foreground">Enter an amount, a token and a recipient to see a live quote.</p>
          )}
        </div>

        <button type="button" onClick={create} disabled={!preview || submitting} className="btn-solid h-12 w-full text-[15px] font-semibold">
          {submitting ? (
            <>
              <Loader variant="spinner" size={16} /> Getting deposit address
            </>
          ) : (
            <>
              Continue <ArrowRight className="size-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className={strong ? "font-semibold tabular" : "tabular"}>{value}</span>
    </div>
  );
}
