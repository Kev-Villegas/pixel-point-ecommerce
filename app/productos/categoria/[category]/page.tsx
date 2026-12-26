import { notFound } from "next/navigation";
import ProductCard from "@/app/_components/ProductCard";
import ProductGrid from "@/app/_components/ProductGrid";
import { listProducts, type ProductSort } from "@/app/_lib/products";

const categories = new Map<string, { name: string; sort: ProductSort }>([
  ["novedades", { name: "Novedades", sort: "createdAt" }],
  ["masvendidos", { name: "Más vendidos", sort: "mostSold" }],
  ["masgustados", { name: "Más gustados", sort: "mostLiked" }],
]);

export default async function ProductCategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const category = categories.get((await params).category.toLowerCase());
  if (!category) notFound();

  const products = await listProducts(category.sort);

  return (
    <section className="mx-auto w-full max-w-screen-2xl px-4 py-5 md:px-10 md:py-8">
      <h1 className="mb-4 text-xl font-bold text-gray-900 md:text-3xl">
        {category.name}
      </h1>
      <ProductGrid>
        {products.map((product, i) => (
          <ProductCard key={product.id} {...product} priority={i < 4} />
        ))}
      </ProductGrid>
    </section>
  );
}
