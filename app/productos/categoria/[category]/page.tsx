"use client";
import { ProductBase } from "@/types/types";
import ProductCard from "@/app/_components/ProductCard";
import ProductGrid, {
  ProductGridSkeleton,
} from "@/app/_components/ProductGrid";
import { useEffect, useState } from "react";
import axios from "axios";
import { useParams } from "next/navigation";
import Link from "next/link";

const sortMap: Record<string, "createdAt" | "mostSold" | "mostLiked"> = {
  novedades: "createdAt",
  masvendidos: "mostSold",
  masgustados: "mostLiked",
};

const categoryNameMap: Record<string, string> = {
  novedades: "Novedades",
  masvendidos: "Más vendidos",
  masgustados: "Más gustados",
};

export default function ProductCategoryPage() {
  const [products, setProducts] = useState<ProductBase[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const params = useParams();
  const category = (params.category as string)?.toLowerCase();
  const mappedCategory = categoryNameMap[category] || category;

  const sort = sortMap[category];

  useEffect(() => {
    if (!sort) {
      setIsLoading(false);
      return;
    }

    axios
      .get<ProductBase[]>(`/api/products?sort=${sort}`)
      .then((res) => setProducts(res.data))
      .finally(() => setIsLoading(false));
  }, [sort]);

  if (!isLoading && !sort) {
    return (
      <section className="flex min-h-[50vh] flex-col items-center justify-center px-4 text-center">
        <p className="text-lg font-medium">Categoría no encontrada</p>
        <Link
          href="/productos"
          className="mt-4 flex h-11 items-center rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground"
        >
          Ver todos los productos
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-screen-2xl px-4 py-5 md:px-10 md:py-8">
      <h1 className="mb-4 text-xl font-bold text-gray-900 md:text-3xl">
        {mappedCategory}
      </h1>
      {isLoading ? (
        <ProductGridSkeleton count={8} />
      ) : (
        <ProductGrid>
          {products.map((product, i) => (
            <ProductCard key={product.id} {...product} priority={i < 4} />
          ))}
        </ProductGrid>
      )}
    </section>
  );
}
