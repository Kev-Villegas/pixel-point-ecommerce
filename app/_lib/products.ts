import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { db } from "@/app/_lib/prisma";
import { searchProducts } from "@/app/_utils/productSearch";

export type ProductSort = "createdAt" | "mostSold" | "mostLiked";

/** Orden del catálogo: primero lo que tiene stock, después el criterio elegido. */
export function productOrderBy(sort?: string | null) {
  const stock = { stock: "desc" as const };
  if (sort === "mostSold") {
    return [stock, { orderItems: { _count: "desc" as const } }];
  }
  if (sort === "mostLiked") {
    return [stock, { likes: { _count: "desc" as const } }];
  }
  return [stock, { createdAt: "desc" as const }];
}

function withProductIds(
  product: Prisma.ProductGetPayload<{ include: { images: true } }>,
) {
  return {
    ...product,
    images: product.images.map((image) => ({
      ...image,
      productId: image.productId ?? 0,
    })),
  };
}

export async function listProducts(sort?: ProductSort) {
  const products = await db.product.findMany({
    include: { images: true },
    orderBy: productOrderBy(sort),
  });
  return products.map(withProductIds);
}

/** Busca por texto y devuelve los productos ordenados por relevancia. */
export async function findProducts(query: string) {
  // Rank over the text columns only, then load the full rows that matched.
  const candidates = await db.product.findMany({
    select: {
      id: true,
      name: true,
      brand: true,
      description: true,
      category: true,
      stock: true,
      price: true,
      properties: { select: { model: true } },
    },
  });

  const ids = searchProducts(
    candidates.map(({ properties, ...product }) => ({
      ...product,
      model: properties?.model,
    })),
    query,
  ).map((product) => product.id);

  if (ids.length === 0) return [];

  const products = await db.product.findMany({
    where: { id: { in: ids } },
    include: { images: true },
  });

  const position = new Map(ids.map((id, i) => [id, i]));
  products.sort((a, b) => position.get(a.id)! - position.get(b.id)!);
  return products.map(withProductIds);
}

/**
 * Producto por el id de la URL, o null si no existe. `cache` evita repetir la
 * consulta entre generateMetadata y la página dentro de la misma visita.
 */
export const getProductById = cache(async (id: string) => {
  if (!/^\d{1,9}$/.test(id)) return null;
  return db.product.findUnique({
    where: { id: Number(id) },
    include: { images: true, properties: true },
  });
});

export type ProductDetails = NonNullable<
  Awaited<ReturnType<typeof getProductById>>
>;
