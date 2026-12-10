"use client";

import { isSolanaAddress, shortAddress, type MeDTO } from "@petrapay/shared";
import { Wallet } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/components/app/auth-provider";
import { CopyButton } from "@/components/app/copy-button";
import { PageHeader } from "@/components/app/dash/ui";
import { TextField } from "@/components/app/field";
import { TokenIcon } from "@/components/app/token-icon";
import { useToast } from "@/components/app/toaster";
import { StatefulButton, type ButtonState } from "@/components/motion/button";
import { useWalletAvailable } from "@/hooks/use-wallet";
import { api, errorMessage } from "@/lib/api";
import { connectSolana } from "@/lib/wallets/solana";

/** The merchant's Solana wallet, where every payment arrives as USDC. */
export default function WalletPage() {
  const { me, refresh } = useAuth();
  const toast = useToast();
  const hasWallet = useWalletAvailable("solana");
  // null = untouched, so the field shows the saved wallet until edited.
  const [draft, setDraft] = useState<string | null>(null);
  const [state, setState] = useState<ButtonState>("idle");
  if (!me) return null;

  const value = (draft ?? me.solanaAddress ?? "").trim();
  const invalid = value.length > 0 && !isSolanaAddress(value);

  const save = async (address = value) => {
    setState("loading");
    try {
      await api<MeDTO>("/me/wallet", { method: "PUT", body: { solanaAddress: address } });
      await refresh();
      setDraft(null);
      setState("success");
      toast.success("Wallet saved", "New payments arrive here as USDC.");
      window.setTimeout(() => setState("idle"), 1200);
    } catch (err) {
      setState("error");
      toast.error("Couldn't save wallet", errorMessage(err));
      window.setTimeout(() => setState("idle"), 1500);
    }
  };

  const useConnected = async () => {
    try {
      const address = await connectSolana();
      setDraft(address);
      await save(address);
    } catch (err) {
      toast.error("Wallet connection failed", errorMessage(err));
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader
        title="Wallet"
        description="Every payment arrives in this Solana wallet as USDC, whatever the customer paid with. PetraPay never holds your funds."
      />

      {me.solanaAddress ? (
        <section className="card flex items-center gap-4 p-5">
          <span className="relative">
            <TokenIcon symbol="USDC" chain="sol" size={40} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">Receiving USDC on Solana</p>
            <p className="truncate font-mono text-xs text-muted-foreground" title={me.solanaAddress}>
              {shortAddress(me.solanaAddress, 8, 8)}
            </p>
          </div>
          <CopyButton value={me.solanaAddress} label="Copy wallet address" />
          <a
            href={`https://solscan.io/account/${me.solanaAddress}`}
            target="_blank"
            rel="noreferrer"
            className="btn-soft h-9 rounded-xl px-3 text-sm font-medium"
          >
            View on Solscan
          </a>
        </section>
      ) : null}

      <section className="card p-5">
        <p className="text-sm font-medium">{me.solanaAddress ? "Change wallet" : "Add your Solana wallet"}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Paste the address from Phantom, Solflare, Backpack or a Ledger. Checkouts already created keep paying the wallet they were made with.
        </p>
        <div className="mt-4 space-y-3">
          <TextField
            value={value}
            onChange={setDraft}
            placeholder="e.g. 7EcDhSYGxXyscszYEp35KHN8vvw3svAuLKTzXwCFLtV"
            aria-label="Solana wallet address"
            mono
            error={invalid ? "That isn't a valid Solana address." : undefined}
          />
          <div className="flex flex-wrap items-center gap-2">
            <StatefulButton
              className="h-11 rounded-2xl px-5"
              state={state}
              onClick={() => save()}
              disabled={!value || invalid || value === me.solanaAddress}
              successText="Saved"
            >
              Save wallet
            </StatefulButton>
            {hasWallet ? (
              <button type="button" onClick={useConnected} className="btn-soft h-11 rounded-2xl px-4 text-sm font-medium">
                <Wallet className="size-4" /> Use my connected wallet
              </button>
            ) : null}
          </div>
        </div>
      </section>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Make sure it&apos;s a wallet you control and can receive USDC (SPL) on Solana, not an exchange deposit address.
      </p>
    </div>
  );
}
