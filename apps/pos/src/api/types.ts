/** Currencies a sale can be priced in. The merchant always receives USDC on Solana. */
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'MYR', 'NGN', 'PHP'] as const;
export type Currency = (typeof CURRENCIES)[number];

export type SaleStatus = 'OPEN' | 'PROCESSING' | 'PAID' | 'CANCELLED' | 'EXPIRED';

/** The terminal's own view of the account (GET /terminal/me). */
export interface Me {
  merchantName: string;
  deviceName: string;
  /** False until the merchant adds a Solana wallet in the dashboard. */
  canAcceptPayments: boolean;
  /** Test terminal: its sales can be paid with a simulated payment on the checkout page. */
  testMode: boolean;
}

/** A sale rung up on this terminal (see apps/api/src/routes/pos.ts). */
export interface Sale {
  id: string;
  number: number;
  status: SaleStatus;
  amount: string;
  currency: Currency;
  note: string;
  testMode: boolean;
  /** The hosted checkout the customer opens by scanning; doubles as their receipt link. */
  checkoutUrl: string;
  /** PNG data URL of checkoutUrl, sent when the sale is created or asked for with ?qr=1. */
  qrDataUrl: string | null;
  paidWith: { symbol: string; chain: string; amount: string } | null;
  /** USDC delivered to the merchant's Solana wallet. */
  received: { usdc: string } | null;
  txHash: string | null;
  createdAt: string;
  expiresAt: string | null;
  paidAt: string | null;
}
