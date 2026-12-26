import { db } from "@/app/_lib/prisma";
import { searchProducts } from "@/app/_utils/productSearch";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") || "").trim().slice(0, 100);

  try {
    if (!query) {
      const products = await db.product.findMany({
        include: { images: true },
        orderBy: { stock: "desc" },
      });
      return NextResponse.json(products);
    }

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

    if (ids.length === 0) return NextResponse.json([]);

    const products = await db.product.findMany({
      where: { id: { in: ids } },
      include: { images: true },
    });

    const position = new Map(ids.map((id, i) => [id, i]));
    products.sort((a, b) => position.get(a.id)! - position.get(b.id)!);

    return NextResponse.json(products);
  } catch (error) {
    console.error("Error in search.ts:", error);

    return NextResponse.json(
      {
        error: "Error al buscar productos",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
