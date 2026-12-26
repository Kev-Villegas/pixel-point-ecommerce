import { levenshteinDistance } from "@/app/_utils/stringUtils";

export type SearchableProduct = {
  id: number;
  name: string;
  brand: string;
  description: string;
  category: string;
  stock: number;
  price: number;
  model?: string | null;
};

/** Words shoppers use for each category, already normalized. */
const CATEGORY_KEYWORDS: Record<string, string> = {
  SMARTPHONE: "celular smartphone",
  CONSOLE: "consola",
  PERIPHERAL: "periferico",
  ACCESSORY: "accesorio",
  DRONE: "dron",
};

/** Different words for the same thing, mapped to the one used to compare. */
const SYNONYMS: Record<string, string> = {
  celulares: "celular",
  cel: "celular",
  telefono: "celular",
  telefonos: "celular",
  movil: "celular",
  moviles: "celular",
  smartphones: "celular",
  smartphone: "celular",
  consolas: "consola",
  joysticks: "joystick",
  control: "joystick",
  controles: "joystick",
  mando: "joystick",
  mandos: "joystick",
  auriculares: "auricular",
  audifono: "auricular",
  audifonos: "auricular",
  headset: "auricular",
  headsets: "auricular",
  headphones: "auricular",
  laptop: "notebook",
  laptops: "notebook",
  notebooks: "notebook",
  drone: "dron",
  drones: "dron",
  accesorios: "accesorio",
  perifericos: "periferico",
  portatiles: "portatil",
};

/** Words that say nothing about which product is wanted. */
const STOPWORDS = new Set(
  (
    "de del la el los las un una unos unas y o en con para por que a al " +
    "precio precios barato barata baratos baratas economico economicos " +
    "oferta ofertas comprar venta nuevo nueva nuevos"
  ).split(" "),
);

/** Everything after these words is what the product works with, not what it is. */
const COMPATIBILITY_WORDS = new Set(["para", "compatible"]);

const UNIT = /^(g|gb|tb|mb|mp|mah|hz|w|mm)$/;

/**
 * Lowercases, strips accents and rewrites the common spellings of a model to a
 * single form: "PS5", "ps 5", "play 5" -> "playstation 5"; "iphone17" ->
 * "iphone 17"; "a 17" -> "a17"; "128 GB" -> "128gb".
 */
export function normalizeText(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/([a-z0-9])\+/g, "$1 plus ")
      .replace(/(\d)[.,](?=\d)/g, "$1.")
      .replace(/[^a-z0-9.]+/g, " ")
      .replace(/\.(?!\d)|(?<!\d)\./g, " ")
      .replace(/\bplay\s+station/g, "playstation")
      .replace(/\b(?:playstation|play|pley|ps)\s*([1-5])\b/g, "playstation $1")
      .replace(/\bps\b/g, "playstation")
      // "galaxya17", "motog06", "pocox8"
      .replace(/\b(galaxy|samsung|motorola|moto|poco)([a-z])(?=\d)/g, "$1 $2")
      .replace(/\b([a-z]{3,})(\d)/g, "$1 $2")
      .replace(/(\d)(?=(?:pro|plus|ultra|max|mini|lite|air)[a-z]*\b)/g, "$1 ")
      .replace(/\bpromax\b/g, "pro max")
      .replace(/\b(\d+)\s+(gb|tb|mah|mp|hz)\b/g, "$1$2")
      .replace(/\b([b-z]|a(?=\s+\d{2}\b))\s+(\d{1,3})\b/g, "$1$2")
      .replace(/\s+/g, " ")
      .trim()
  );
}

const canonical = (word: string) => SYNONYMS[word] ?? word;

const tokenize = (text: string) =>
  normalizeText(text).split(" ").filter(Boolean);

function getQueryTokens(query: string): string[] {
  const words = tokenize(query);
  const meaningful = words.filter((w) => !STOPWORDS.has(w));
  return [...new Set(meaningful.map(canonical))];
}

/** How well a query token matches a product word: 0 (no match) to 1 (exact). */
function matchWord(token: string, word: string): number {
  if (token === word) return 1;
  if (!word.startsWith(token)) return 0;

  if (/^\d+$/.test(token)) {
    // "15" finds "15c", but "8" must not find "8gb" nor "1" find "17".
    const rest = word.slice(token.length);
    if (!/^[a-z]+$/.test(rest)) return 0;
    if (UNIT.test(rest) && Number(token) < 32) return 0;
    return 0.6;
  }
  return token.length > 1 ? 0.7 : 0;
}

/**
 * For near matches, a name ("playstation") says more than a number or a short
 * suffix ("5", "pro").
 */
const relevanceOf = (token: string) => (/^[a-z]{4,}$/.test(token) ? 2 : 1);

/** With equal matches ("redmi"), phones and consoles go before accessories. */
const MAIN_CATEGORIES = new Set(["SMARTPHONE", "CONSOLE"]);

type IndexedProduct<T> = {
  product: T;
  /** Words that identify the product, with how much each one counts. */
  words: { word: string; weight: number }[];
  /** Name as a single string, to reward words that appear together. */
  phrase: string;
  description: Set<string>;
};

function indexProduct<T extends SearchableProduct>(
  product: T,
): IndexedProduct<T> {
  const nameWords = tokenize(product.name);
  const words: IndexedProduct<T>["words"] = [];

  let weight = 10;
  nameWords.forEach((raw, i) => {
    if (COMPATIBILITY_WORDS.has(raw)) weight = 4;
    words.push({ word: canonical(raw), weight });
    // Lets "airpodspro" or "galaxya17" find the words written separately.
    const next = nameWords[i + 1];
    if (next) words.push({ word: raw + next, weight: weight * 0.8 });
  });
  for (const raw of tokenize(product.brand)) {
    words.push({ word: canonical(raw), weight: 6 });
  }
  for (const raw of tokenize(product.model ?? "")) {
    words.push({ word: canonical(raw), weight: 5 });
  }
  for (const word of (CATEGORY_KEYWORDS[product.category] ?? "").split(" ")) {
    if (word) words.push({ word: canonical(word), weight: 3 });
  }

  return {
    product,
    words,
    phrase: ` ${nameWords.map(canonical).join(" ")} `,
    description: new Set(tokenize(product.description).map(canonical)),
  };
}

/** Replaces a word nobody uses in the catalog with the closest one that exists. */
function correctToken(token: string, vocabulary: Set<string>): string {
  if (token.length < 4 || /\d/.test(token)) return token;

  const maxDistance = token.length >= 7 ? 2 : 1;
  let best = token;
  let bestDistance = maxDistance + 1;
  for (const word of vocabulary) {
    if (/\d/.test(word) || Math.abs(word.length - token.length) > maxDistance) {
      continue;
    }
    const distance = levenshteinDistance(token, word);
    if (distance < bestDistance) {
      best = word;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * Finds the products that match a shopper's search, best match first.
 *
 * Every word must match. If no product has them all (e.g. "ps5 pro"), returns
 * the products that match the most words so the shopper sees close options.
 */
export function searchProducts<T extends SearchableProduct>(
  products: T[],
  query: string,
): T[] {
  const rawTokens = getQueryTokens(query);
  // Only generic words ("ofertas", "precios"): there is nothing to filter by.
  if (rawTokens.length === 0) return normalizeText(query) ? [...products] : [];

  const index = products.map(indexProduct);
  const vocabulary = new Set(
    [
      ...index.flatMap((p) => p.words.map((w) => w.word)),
      ...Object.values(SYNONYMS),
    ].filter((w) => w.length >= 4),
  );

  const isKnown = (token: string) =>
    index.some(
      (p) =>
        p.words.some((w) => matchWord(token, w.word) > 0) ||
        p.description.has(token),
    );
  const tokens = rawTokens.map((t) =>
    isKnown(t) ? t : correctToken(t, vocabulary),
  );

  const results = index.map((entry) => {
    let score = MAIN_CATEGORIES.has(entry.product.category) ? 1 : 0;
    let inIdentity = 0;
    let matched = 0;
    let closeness = 0;

    for (const token of tokens) {
      let best = 0;
      for (const { word, weight } of entry.words) {
        best = Math.max(best, matchWord(token, word) * weight);
      }
      if (best > 0) {
        inIdentity++;
        closeness += relevanceOf(token);
        matched++;
        score += best;
      } else if (!/\d/.test(token) && entry.description.has(token)) {
        matched++;
        score += 1;
      }
    }

    for (let i = 0; i < tokens.length - 1; i++) {
      if (entry.phrase.includes(` ${tokens[i]} ${tokens[i + 1]} `)) score += 5;
    }

    return { product: entry.product, score, inIdentity, matched, closeness };
  });

  const complete = results.filter((r) => r.matched === tokens.length);
  let found = complete;
  if (complete.length === 0) {
    // Only count words in the name, brand, model or category for near matches.
    const most = Math.max(0, ...results.map((r) => r.closeness));
    const total = tokens.reduce((sum, t) => sum + relevanceOf(t), 0);
    found =
      most * 2 >= total
        ? results.filter((r) => most > 0 && r.closeness === most)
        : [];
  }

  const isDirect = (r: (typeof results)[number]) =>
    r.inIdentity === r.matched ? 1 : 0;

  return found
    .sort(
      (a, b) =>
        // A product that only mentions a word in its description goes last.
        isDirect(b) - isDirect(a) ||
        Number(b.product.stock > 0) - Number(a.product.stock > 0) ||
        b.score - a.score ||
        a.product.price - b.product.price ||
        b.product.id - a.product.id,
    )
    .map((r) => r.product);
}
