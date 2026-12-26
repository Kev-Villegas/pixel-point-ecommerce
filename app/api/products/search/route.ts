import { db } from "@/app/_lib/prisma";
import { findProducts } from "@/app/_lib/products";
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

    return NextResponse.json(await findProducts(query));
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
