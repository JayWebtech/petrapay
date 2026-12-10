import assert from "node:assert/strict";
import { test } from "node:test";
import { currencyForCountry, isDisplayCurrency } from "../src/fiat.ts";

test("maps countries to the currencies CoinGecko prices", () => {
  assert.equal(currencyForCountry("NG"), "NGN");
  assert.equal(currencyForCountry("de"), "EUR");
  assert.equal(currencyForCountry("US"), "USD");
  assert.equal(currencyForCountry("KE"), null); // CoinGecko has no KES rate
  assert.equal(currencyForCountry(null), null);
  assert.ok(isDisplayCurrency("GBP"));
  assert.ok(!isDisplayCurrency("ZEC"));
});
