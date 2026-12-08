import { NextRequest, NextResponse } from "next/server";
import { db } from "@/app/_lib/prisma";

/**
 * Returns the current price and stock for the products in a cart, so the
 * client can refresh a cart that was saved days ago.
 */
export async function POST(request: NextRequest) {
  try {
    const { ids } = await request.json();

    if (
      !Array.isArray(ids) ||
      ids.length === 0 ||
      ids.length > 50 ||
      !ids.every((id) => Number.isInteger(id) && id > 0)
    ) {
      return NextResponse.json({ error: "IDs inválidos" }, { status: 400 });
    }

    const products = await db.product.findMany({
      where: { id: { in: ids } },
      select: { id: true, price: true, stock: true, name: true },
    });

    return NextResponse.json({ products });
  } catch (error) {
    console.error("Error validando el carrito:", error);
    return NextResponse.json(
      { error: "Error validando el carrito" },
      { status: 500 },
    );
  }
}
