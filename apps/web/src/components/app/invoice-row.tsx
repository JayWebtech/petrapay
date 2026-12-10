"use client";

import { formatMoney, type InvoiceDTO } from "@petrapay/shared";

export function formatInvoiceAmount(invoice: Pick<InvoiceDTO, "currency" | "amount">) {
  return formatMoney(invoice.amount, invoice.currency);
}

export function payUrl(id: string) {
  if (typeof window === "undefined") return `/pay/${id}`;
  return `${window.location.origin}/pay/${id}`;
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) {
  return new Date(iso).toLocaleDateString("en-US", opts);
}
