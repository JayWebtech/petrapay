import { currencyForCountry, type DisplayCurrency } from "@petrapay/shared";
import { headers } from "next/headers";

/**
 * The visitor's likely currency, for showing prices in their own money. Vercel tags each request with
 * the visitor's country; elsewhere (e.g. local dev) the browser language's region ("en-NG") stands in.
 * Nothing about the visitor is sent anywhere.
 */
export async function viewerCurrency(): Promise<DisplayCurrency | null> {
  const h = await headers();
  const country = h.get("x-vercel-ip-country") ?? /^[a-z]{2,3}-([A-Z]{2})\b/i.exec(h.get("accept-language") ?? "")?.[1];
  return currencyForCountry(country);
}
