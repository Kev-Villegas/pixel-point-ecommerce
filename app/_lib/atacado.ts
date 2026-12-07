// Cliente de lectura para el catálogo de Atacado Connect (proveedor).
//
// El sitio renderiza en el servidor: los datos salen del JSON-LD (nombre,
// SKU, precio en USD, disponibilidad) y del HTML (especificaciones e
// imágenes). No hace falta navegador. Solo se piden URLs de atacadoconnect.com.

const BASE_URL = "https://atacadoconnect.com";
const ALLOWED_HOSTS = new Set(["atacadoconnect.com", "www.atacadoconnect.com"]);
const REQUEST_TIMEOUT_MS = 20000;

export type SupplierProduct = {
  sku: string;
  url: string;
  name: string;
  /** En portugués, tal cual la publica el proveedor. */
  description: string;
  brand: string;
  category: string | null;
  priceUsd: number;
  inStock: boolean;
  images: string[];
  /** Especificaciones en portugués: etiqueta → valor. */
  specs: Record<string, string>;
};

export type SupplierSearchResult = {
  sku: string;
  url: string;
  name: string;
  /** null cuando el proveedor no muestra precio (producto agotado). */
  priceUsd: number | null;
  available: boolean;
};

/** Acepta una URL de producto o solo el código (SKU) del proveedor. */
export function resolveSupplierUrl(urlOrSku: string): string {
  const input = urlOrSku.trim();
  if (/^\d+$/.test(input)) {
    // El sitio redirige /produto/x/x/<sku> a la URL canónica.
    return `${BASE_URL}/produto/x/x/${input}`;
  }
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new Error(
      "Pasá una URL de atacadoconnect.com o el código numérico del producto.",
    );
  }
  if (url.protocol !== "https:" || !ALLOWED_HOSTS.has(url.hostname)) {
    throw new Error("Solo se admiten URLs de https://atacadoconnect.com");
  }
  return url.toString();
}

async function fetchHtml(url: string): Promise<{ html: string; url: string }> {
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept-Language": "pt-BR,pt;q=0.9,es;q=0.8",
    },
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  // Tras las redirecciones el host tiene que seguir siendo el proveedor.
  const finalUrl = new URL(res.url || url);
  if (!ALLOWED_HOSTS.has(finalUrl.hostname)) {
    throw new Error(`Redirección inesperada a ${finalUrl.hostname}`);
  }
  if (res.status === 404) throw new Error("Producto no encontrado en Atacado");
  if (!res.ok) throw new Error(`Atacado respondió ${res.status}`);
  return { html: await res.text(), url: finalUrl.toString() };
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const n =
        code[1] === "x" || code[1] === "X"
          ? parseInt(code.slice(2), 16)
          : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

function stripTags(html: string): string {
  return decodeEntities(
    html
      .replace(/<!-- -->/g, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " "),
  ).trim();
}

/** "1.450,00" → 1450 */
export function parseBrazilianNumber(text: string): number | null {
  const n = Number(text.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function readJsonLd(html: string): any[] {
  const blocks: any[] = [];
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  for (const match of html.matchAll(re)) {
    try {
      const parsed = JSON.parse(match[1]);
      blocks.push(...(Array.isArray(parsed) ? parsed : [parsed]));
    } catch {
      // Bloque mal formado: se ignora.
    }
  }
  return blocks;
}

function extractSpecs(html: string): Record<string, string> {
  const start = html.search(/>Especifica[çc][õo]es<\/h2>/);
  if (start === -1) return {};
  const end = html.indexOf("As descrições e especificações", start);
  const section = html.slice(start, end === -1 ? start + 50000 : end);

  const specs: Record<string, string> = {};
  // Cada fila: <div ...><span ...>Etiqueta</span><span ...>Valor</span></div>
  const rowRe =
    /<div class="border-b[^"]*"[^>]*>\s*<span[^>]*>([\s\S]*?)<\/span>\s*<span[^>]*>([\s\S]*?)<\/span>/g;
  for (const [, rawLabel, rawValue] of section.matchAll(rowRe)) {
    const label = stripTags(rawLabel);
    const value = stripTags(rawValue);
    if (label && value) specs[label] = value;
  }
  return specs;
}

function extractImages(html: string, sku: string): string[] {
  // Las versiones dentro de /capa/ son miniaturas; se usan las grandes.
  const re = new RegExp(
    `https://cdn\\.atacadoconnect\\.com/produtos/${sku}/(?!capa/)[^"'\\\\\\s?]+\\.(?:jpe?g|png|webp)`,
    "gi",
  );
  const byName = new Map<string, string>();
  for (const [url] of html.matchAll(re)) {
    const key = url.replace(/\.(?:jpe?g|png|webp)$/i, "");
    // Se prefiere JPG/PNG sobre WEBP del mismo archivo.
    const current = byName.get(key);
    if (!current || (/\.webp$/i.test(current) && !/\.webp$/i.test(url))) {
      byName.set(key, url);
    }
  }
  return [...byName.values()];
}

export async function getSupplierProduct(
  urlOrSku: string,
): Promise<SupplierProduct> {
  const { html, url } = await fetchHtml(resolveSupplierUrl(urlOrSku));
  const ld = readJsonLd(html);
  const product = ld.find((b) => b?.["@type"] === "Product");
  if (!product) {
    throw new Error("La página no tiene datos de producto (¿es una ficha?)");
  }

  const breadcrumb = ld.find((b) => b?.["@type"] === "BreadcrumbList");
  const crumbs: string[] = (breadcrumb?.itemListElement ?? [])
    .map((i: any) => i?.name)
    .filter(Boolean);

  const offer = Array.isArray(product.offers)
    ? product.offers[0]
    : product.offers;
  const sku = String(product.sku ?? url.match(/\/(\d+)(?:[?#]|$)/)?.[1] ?? "");
  const images = extractImages(html, sku);
  const ldImage = typeof product.image === "string" ? product.image : null;
  if (images.length === 0 && ldImage) images.push(ldImage);

  return {
    sku,
    url: product.url ?? url,
    name: decodeEntities(String(product.name ?? "")).trim(),
    description: decodeEntities(String(product.description ?? "")).trim(),
    brand: String(product.brand?.name ?? product.brand ?? "").trim(),
    // [Home, Categoría, Subcategoría, Producto]
    category: crumbs.length >= 3 ? crumbs[crumbs.length - 2] : null,
    priceUsd: Number(offer?.price ?? 0),
    inStock: String(offer?.availability ?? "").endsWith("/InStock"),
    images,
    specs: extractSpecs(html),
  };
}

export async function searchSupplier(
  query: string,
): Promise<SupplierSearchResult[]> {
  const slug = encodeURIComponent(
    query.trim().toLowerCase().replace(/\s+/g, "-"),
  );
  const { html } = await fetchHtml(`${BASE_URL}/termo/${slug}`);

  const list = readJsonLd(html).find((b) => b?.["@type"] === "ItemList");
  const urls: string[] = (list?.itemListElement ?? [])
    .map((i: any) => i?.url)
    .filter((u: unknown): u is string => typeof u === "string");

  // Nombre y precio salen de la tarjeta de cada producto en el HTML.
  return urls.map((url) => {
    const sku = url.match(/\/(\d+)$/)?.[1] ?? "";
    const path = new URL(url).pathname;
    const cardStart = html.indexOf(`href="${path}"`);
    let name = "";
    let priceUsd: number | null = null;
    let available = true;
    if (cardStart !== -1) {
      // La tarjeta termina donde empieza el link a otro producto.
      const linkRe = /href="(\/produto\/[^"]+)"/g;
      linkRe.lastIndex = cardStart;
      let cardEnd = Math.min(html.length, cardStart + 12000);
      for (const m of html.matchAll(linkRe)) {
        if (m[1] !== path) {
          cardEnd = Math.min(cardEnd, m.index);
          break;
        }
      }
      const card = html.slice(cardStart, cardEnd);
      const alt = card.match(/<img alt="([^"]+)"/);
      if (alt) name = decodeEntities(alt[1]);
      const price = card.match(/U\$\s*(?:<!-- -->)?\s*([\d.]+,\d{2})/);
      if (price) priceUsd = parseBrazilianNumber(price[1]);
      if (/Indispon[íi]vel/i.test(card)) available = false;
    }
    if (!name) {
      name = path.split("/").slice(-2, -1)[0]?.replace(/-/g, " ") ?? sku;
    }
    return {
      sku,
      url,
      name,
      priceUsd,
      available: available && priceUsd !== null,
    };
  });
}
