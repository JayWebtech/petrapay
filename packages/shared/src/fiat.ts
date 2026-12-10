/**
 * Currencies a checkout can show a visitor's equivalent in: the fiat currencies CoinGecko prices
 * USDC in (/simple/supported_vs_currencies). Visitors elsewhere just don't see a local estimate.
 */
export const DISPLAY_CURRENCIES = [
  "AED", "ARS", "AUD", "BDT", "BHD", "BMD", "BRL", "CAD", "CHF", "CLP", "CNY", "CZK", "DKK", "EUR", "GBP",
  "GEL", "HKD", "HUF", "IDR", "ILS", "INR", "JPY", "KRW", "KWD", "LKR", "MMK", "MXN", "MYR", "NGN", "NOK",
  "NZD", "PHP", "PKR", "PLN", "RUB", "SAR", "SEK", "SGD", "THB", "TRY", "TWD", "UAH", "USD", "VND", "ZAR",
] as const;
export type DisplayCurrency = (typeof DISPLAY_CURRENCIES)[number];

const EUROZONE = ["AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK"];

const BY_COUNTRY: Record<string, DisplayCurrency> = {
  ...Object.fromEntries(EUROZONE.map((c) => [c, "EUR" as const])),
  AE: "AED", AR: "ARS", AU: "AUD", BD: "BDT", BH: "BHD", BM: "BMD", BR: "BRL", CA: "CAD", CH: "CHF", LI: "CHF",
  CL: "CLP", CN: "CNY", CZ: "CZK", DK: "DKK", GB: "GBP", GE: "GEL", HK: "HKD", HU: "HUF", ID: "IDR", IL: "ILS",
  IN: "INR", JP: "JPY", KR: "KRW", KW: "KWD", LK: "LKR", MM: "MMK", MX: "MXN", MY: "MYR", NG: "NGN", NO: "NOK",
  NZ: "NZD", PH: "PHP", PK: "PKR", PL: "PLN", RU: "RUB", SA: "SAR", SE: "SEK", SG: "SGD", TH: "THB", TR: "TRY",
  TW: "TWD", UA: "UAH", US: "USD", EC: "USD", SV: "USD", PA: "USD", PR: "USD", VN: "VND", ZA: "ZAR",
};

/** The currency for an ISO 3166 country code (e.g. "NG" → "NGN"), or null if CoinGecko doesn't price it. */
export function currencyForCountry(country: string | null | undefined): DisplayCurrency | null {
  return (country && BY_COUNTRY[country.toUpperCase()]) || null;
}

export function isDisplayCurrency(code: string): code is DisplayCurrency {
  return (DISPLAY_CURRENCIES as readonly string[]).includes(code);
}
