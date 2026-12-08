import { db } from "@/app/_lib/prisma";

export type CartLineInput = { id: number; quantity: number };

export type PricedLine = {
  id: number;
  name: string;
  description: string;
  brand: string;
  price: number;
  stock: number;
  quantity: number;
  imageUrl: string | null;
};

export type CartProblem = {
  id: number;
  name: string | null;
  reason: "not_found" | "out_of_stock" | "insufficient_stock" | "no_price";
  stock: number;
};

const MAX_QUANTITY = 20;

/** Normalizes untrusted cart input: integer ids, merged duplicates, sane quantities. */
export function parseCartInput(raw: unknown): CartLineInput[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 50) return null;

  const merged = new Map<number, number>();
  for (const item of raw) {
    const id = Number(item?.id);
    const quantity = Number(item?.quantity);
    if (!Number.isInteger(id) || id <= 0) return null;
    if (!Number.isInteger(quantity) || quantity < 1) return null;
    merged.set(id, (merged.get(id) ?? 0) + quantity);
  }

  const lines = [...merged.entries()].map(([id, quantity]) => ({
    id,
    quantity,
  }));
  if (lines.some((l) => l.quantity > MAX_QUANTITY)) return null;
  return lines;
}

/**
 * Looks up current prices and stock in the database. The client never
 * decides what anything costs.
 */
export async function priceCart(lines: CartLineInput[]) {
  const products = await db.product.findMany({
    where: { id: { in: lines.map((l) => l.id) } },
    include: { images: { take: 1, orderBy: { id: "asc" } } },
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  const priced: PricedLine[] = [];
  const problems: CartProblem[] = [];

  for (const line of lines) {
    const product = byId.get(line.id);
    if (!product) {
      problems.push({ id: line.id, name: null, reason: "not_found", stock: 0 });
      continue;
    }
    if (!(product.price > 0)) {
      problems.push({
        id: product.id,
        name: product.name,
        reason: "no_price",
        stock: product.stock,
      });
      continue;
    }
    if (product.stock < line.quantity) {
      problems.push({
        id: product.id,
        name: product.name,
        reason: product.stock < 1 ? "out_of_stock" : "insufficient_stock",
        stock: Math.max(product.stock, 0),
      });
      continue;
    }
    priced.push({
      id: product.id,
      name: product.name,
      description: product.description,
      brand: product.brand,
      price: product.price,
      stock: product.stock,
      quantity: line.quantity,
      imageUrl: product.images[0]?.url ?? null,
    });
  }

  const total = priced.reduce((sum, l) => sum + l.price * l.quantity, 0);
  return { lines: priced, problems, total };
}
