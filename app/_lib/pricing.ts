// Conversión de costos del proveedor (USD) a precio de venta en pesos.
//
// La cotización sale del USDT de Belo (vía CriptoYa, precio de compra "ask").
// Si la consulta falla se usa una cotización fija de respaldo.

const BELO_USDT_URL = "https://criptoya.com/api/belo/usdt/ars/1";
const CACHE_TTL_MS = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8000;

function numberFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export const pricingConfig = {
  /** Cotización usada si Belo/CriptoYa no responde. */
  get fallbackRate() {
    return numberFromEnv("USD_ARS_FALLBACK_RATE", 1760);
  },
  /** Margen de ganancia en %, aplicado sobre el costo en pesos. */
  get markupPercent() {
    const raw = process.env.PRICE_MARKUP_PERCENT;
    const value = raw === undefined ? 25 : Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : 25;
  },
  /** El precio final se redondea hacia arriba a este múltiplo. */
  get roundTo() {
    return numberFromEnv("PRICE_ROUND_TO", 1000);
  },
};

export type ExchangeRate = {
  rate: number;
  source: "belo-usdt" | "fallback";
  fetchedAt: string;
  /** Motivo por el que se usó la cotización de respaldo. */
  error?: string;
};

let cached: { value: ExchangeRate; expiresAt: number } | null = null;

export async function getUsdArsRate(
  options: { forceRefresh?: boolean } = {},
): Promise<ExchangeRate> {
  if (!options.forceRefresh && cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  let value: ExchangeRate;
  try {
    const res = await fetch(BELO_USDT_URL, {
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`CriptoYa respondió ${res.status}`);
    const data = (await res.json()) as { ask?: unknown; totalAsk?: unknown };
    const rate = Number(data.totalAsk ?? data.ask);
    // Valor absurdo = respuesta rota; mejor usar el respaldo.
    if (!Number.isFinite(rate) || rate < 100 || rate > 100000) {
      throw new Error(`Cotización inválida: ${String(data.ask)}`);
    }
    value = { rate, source: "belo-usdt", fetchedAt: new Date().toISOString() };
    cached = { value, expiresAt: Date.now() + CACHE_TTL_MS };
  } catch (error) {
    value = {
      rate: pricingConfig.fallbackRate,
      source: "fallback",
      fetchedAt: new Date().toISOString(),
      error: error instanceof Error ? error.message : String(error),
    };
    // No se cachea el respaldo: el próximo pedido vuelve a intentar Belo.
  }
  return value;
}

export function roundUpTo(amount: number, step: number): number {
  if (step <= 1) return Math.ceil(amount);
  return Math.ceil(amount / step) * step;
}

export type PriceQuote = {
  costUsd: number;
  rate: number;
  rateSource: ExchangeRate["source"];
  markupPercent: number;
  costArs: number;
  priceArs: number;
};

/** Precio de venta = costo USD × cotización × (1 + margen), redondeado hacia arriba. */
export function quotePrice(
  costUsd: number,
  exchange: Pick<ExchangeRate, "rate" | "source">,
  markupPercent = pricingConfig.markupPercent,
): PriceQuote {
  const costArs = costUsd * exchange.rate;
  const priceArs = roundUpTo(
    costArs * (1 + markupPercent / 100),
    pricingConfig.roundTo,
  );
  return {
    costUsd,
    rate: exchange.rate,
    rateSource: exchange.source,
    markupPercent,
    costArs: Math.round(costArs),
    priceArs,
  };
}
