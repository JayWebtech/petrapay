import { toBaseUnits, type Currency, type DisplayCurrency, type TokenCheckDTO, type TokenDTO } from "@petrapay/shared";
import { env } from "../env.ts";
import { HttpError } from "../lib/http.ts";

/**
 * CoinGecko market data: the fiat value of USDC (to convert a merchant's local-currency price into
 * USDC) and onchain liquidity for the token a customer pays with. Responses are cached briefly.
 */

const BASE = env.COINGECKO_PLAN === "pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
const KEY_HEADER = env.COINGECKO_PLAN === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key";

const cache = new Map<string, { at: number; value: unknown }>();

async function cg<T>(path: string, ttlMs: number): Promise<T> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const res = await fetch(`${BASE}${path}`, {
    headers: { accept: "application/json", ...(env.COINGECKO_API_KEY ? { [KEY_HEADER]: env.COINGECKO_API_KEY } : {}) },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw Object.assign(new Error(`CoinGecko ${path}: HTTP ${res.status}`), { status: res.status });
  const value = (await res.json()) as T;
  cache.set(path, { at: Date.now(), value });
  return value;
}

// ---------- Fiat → USDC ----------

/** How many units of a fiat currency one USDC is worth (e.g. 1365.01 NGN). */
export async function fiatPerUsdc(currency: Currency | DisplayCurrency): Promise<number> {
  const vs = currency.toLowerCase();
  const data = await cg<{ "usd-coin"?: Record<string, number> }>(`/simple/price?ids=usd-coin&vs_currencies=${vs}`, 60_000);
  const rate = data["usd-coin"]?.[vs];
  if (!(rate && rate > 0)) throw new Error(`No USDC/${currency} rate`);
  return rate;
}

/**
 * USDC due for a local-currency amount, rounded up to the cent so the merchant never receives less.
 * USD is 1:1: a $10 price is 10 USDC.
 */
export async function usdcForAmount(amount: string, currency: Currency): Promise<string> {
  if (currency === "USD") return amount;
  let rate: number;
  try {
    rate = await fiatPerUsdc(currency);
  } catch {
    throw new HttpError(503, `The ${currency} exchange rate is unavailable right now. Try again in a minute.`);
  }
  // Integer math in micro-units of the fiat amount, then cents of USDC.
  const micro = toBaseUnits(amount, 6);
  const rateMicro = BigInt(Math.round(rate * 1e6));
  const cents = (micro * 100n + rateMicro - 1n) / rateMicro;
  return `${cents / 100n}.${(cents % 100n).toString().padStart(2, "0")}`;
}

// ---------- Token checks ----------

/** The swap network's chain codes → CoinGecko onchain network ids. */
const NETWORKS: Record<string, string> = {
  sol: "solana",
  eth: "eth",
  base: "base",
  arb: "arbitrum",
  op: "optimism",
  pol: "polygon_pos",
  bsc: "bsc",
  avax: "avax",
  gnosis: "xdai",
  bera: "berachain",
  scroll: "scroll",
  ton: "ton",
  sui: "sui-network",
  aptos: "aptos",
  tron: "tron",
};

/** Wrapped forms of native coins, so their pools can be looked up. */
const WRAPPED: Record<string, string> = { sol: "So11111111111111111111111111111111111111112" };

type Pool = { attributes: { reserve_in_usd: string | null } };
type TokenInfo = { data?: { attributes?: { mint_authority?: string | null; freeze_authority?: string | null } } };
type TokenPrice = { data?: { attributes?: { price_usd?: string | null } } };

const usd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${Math.round(n / 1e3)}K` : `$${Math.round(n)}`;

/**
 * Plain-language check of a token before a customer pays `amountUsd` with it: is there enough
 * liquidity to swap it without the price slipping, and (on Solana) can the issuer mint or freeze it.
 */
export async function checkToken(token: TokenDTO, amountUsd: number): Promise<TokenCheckDTO> {
  const network = NETWORKS[token.blockchain];
  const address = token.contractAddress ?? WRAPPED[token.blockchain];
  const base: TokenCheckDTO = {
    symbol: token.symbol,
    priceUsd: token.priceUsd || null,
    liquidityUsd: null,
    verdict: "unknown",
    summary: `${token.symbol} is a major coin; it swaps easily at this amount.`,
    mintAuthority: null,
    freezeAuthority: null,
  };
  // Native coins of their own chains (BTC, ETH, …) have no single pool to read and trade everywhere.
  if (!network || !address) return { ...base, verdict: "deep" };

  try {
    const path = `/onchain/networks/${network}/tokens/${address}`;
    const [pools, price, info] = await Promise.all([
      cg<{ data?: Pool[] }>(`${path}/pools?page=1`, 300_000),
      cg<TokenPrice>(path, 120_000).catch(() => null),
      network === "solana" && token.contractAddress ? cg<TokenInfo>(`${path}/info`, 3_600_000).catch(() => null) : Promise.resolve(null),
    ]);
    const liquidity = (pools.data ?? []).slice(0, 5).reduce((sum, p) => sum + Number(p.attributes.reserve_in_usd ?? 0), 0);
    const priceUsd = Number(price?.data?.attributes?.price_usd) || base.priceUsd;
    const attrs = info?.data?.attributes;
    const mintAuthority = attrs ? !!attrs.mint_authority : null;
    const freezeAuthority = attrs ? !!attrs.freeze_authority : null;

    const verdict: TokenCheckDTO["verdict"] = liquidity >= 250_000 ? "deep" : liquidity >= amountUsd * 20 ? "ok" : liquidity > 0 ? "thin" : "unknown";
    const summary =
      verdict === "deep"
        ? `${token.symbol} has ${usd(liquidity)} of liquidity, plenty for this payment.`
        : verdict === "ok"
          ? `${token.symbol} has ${usd(liquidity)} of liquidity: enough for this payment.`
          : verdict === "thin"
            ? `Only ${usd(liquidity)} of ${token.symbol} liquidity: the swap may cost more than quoted, or be refunded. A stablecoin is safer.`
            : `CoinGecko has no pool data for ${token.symbol}. A stablecoin is safer.`;
    // Big regulated stablecoins keep these authorities by design; only flag them on smaller tokens.
    const risk =
      verdict === "deep" ? "" : freezeAuthority ? " Its issuer can freeze balances." : mintAuthority ? " Its issuer can still mint more." : "";
    return { ...base, priceUsd, liquidityUsd: liquidity || null, verdict, summary: summary + risk, mintAuthority, freezeAuthority };
  } catch (err) {
    // 404: CoinGecko doesn't index this token; anything else is a passing outage.
    const summary =
      (err as { status?: number }).status === 404
        ? `CoinGecko has no pool data for ${token.symbol}. A stablecoin is safer.`
        : `Couldn't check ${token.symbol}'s liquidity right now.`;
    return { ...base, summary };
  }
}
