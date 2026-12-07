"use client";

import ProductResults from "@/app/_components/ProductResults";
import { Image } from "@/types/types";
import { Product } from "@prisma/client";

type ProductWithImages = Product & {
  images: Image[];
};
interface ProductByBrandListProps {
  products: ProductWithImages[];
}

export default function ProductByBrandList({
  products,
}: ProductByBrandListProps) {
  if (products.length === 0) {
    return (
      <p className="py-12 text-center text-muted-foreground">
        No se encontraron productos de esta marca.
      </p>
    );
  }

  return <ProductResults products={products} showBrandFilter={false} />;
}
