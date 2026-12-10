import { formatMoney, type PublicInvoiceDTO } from "@petrapay/shared";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { serverApi } from "@/lib/api";
import { viewerCurrency } from "@/lib/viewer-currency";
import { Checkout } from "./checkout";

async function load(id: string) {
  return serverApi<PublicInvoiceDTO>(`/public/invoices/${encodeURIComponent(id)}`);
}

export async function generateMetadata({ params }: PageProps<"/pay/[id]">): Promise<Metadata> {
  const { id } = await params;
  const invoice = await load(id);
  if (!invoice) return { title: "Invoice not found" };
  const amount = formatMoney(invoice.amount, invoice.currency);
  return {
    title: `${amount} · ${invoice.creatorName}`,
    description: `${invoice.title}. Pay with USDC, SOL, ETH or 190+ other tokens.`,
    robots: { index: false, follow: false },
  };
}

export default async function PayPage({ params, searchParams }: PageProps<"/pay/[id]">) {
  const { id } = await params;
  const { method } = await searchParams;
  const invoice = await load(id);
  if (!invoice) notFound();
  // Payment links hand over with ?method=solana when the payer chose Solana Pay.
  return <Checkout initial={invoice} initialView={method === "solana" ? "solana" : "choose"} viewer={await viewerCurrency()} />;
}
