import { Suspense } from "react";
import Link from "next/link";
import { PackageSearch, SearchX } from "lucide-react";
import ProductResults from "@/app/_components/ProductResults";
import { ProductGridSkeleton } from "@/app/_components/ProductGrid";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { findProducts, listProducts } from "@/app/_lib/products";

const SUGGESTIONS = ["iPhone", "Samsung", "Xiaomi", "Motorola", "PlayStation"];

function ProductsSkeleton() {
  return (
    <section className="mx-auto w-full max-w-screen-2xl px-4 py-5 md:px-10 md:py-8">
      <Skeleton className="mb-2 h-4 w-28" />
      <Skeleton className="mb-5 h-7 w-56" />
      <div className="mb-4 flex gap-2">
        <Skeleton className="h-9 w-24 rounded-full" />
        <Skeleton className="h-9 w-20 rounded-full" />
        <Skeleton className="ml-auto h-9 w-32 rounded-full" />
      </div>
      <ProductGridSkeleton count={8} />
    </section>
  );
}

async function ProductsContent({ query }: { query: string }) {
  const products = query ? await findProducts(query) : await listProducts();

  if (products.length === 0) {
    return (
      <section className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 py-12 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white shadow-sm">
          {query ? (
            <SearchX className="h-8 w-8 text-muted-foreground" />
          ) : (
            <PackageSearch className="h-8 w-8 text-muted-foreground" />
          )}
        </div>
        <h1 className="mb-0 text-xl font-bold text-gray-900">
          {query
            ? `Sin resultados para "${query}"`
            : "No hay productos disponibles"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {query
            ? "Revisá la ortografía o probá con un término más general."
            : "Actualmente no hay productos en el catálogo."}
        </p>

        {query && (
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {SUGGESTIONS.map((s) => (
              <Link
                key={s}
                href={`/productos?q=${encodeURIComponent(s)}`}
                className="flex h-9 items-center rounded-full border border-gray-200 bg-white px-3.5 text-sm font-medium text-gray-700"
              >
                {s}
              </Link>
            ))}
          </div>
        )}

        <div className="mt-6 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          {query && (
            <Link
              href="/productos"
              className="flex h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground"
            >
              Ver todo el catálogo
            </Link>
          )}
          <Link
            href="/"
            className="flex h-11 items-center justify-center rounded-full border border-gray-300 bg-white px-6 text-sm font-medium text-gray-700"
          >
            Volver al inicio
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-screen-2xl px-4 py-5 md:px-10 md:py-8">
      <header className="mb-4">
        {query ? (
          <>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Resultados de búsqueda
            </p>
            <h1 className="mb-0 mt-0.5 line-clamp-2 text-xl font-bold text-gray-900 md:text-3xl">
              &ldquo;{query}&rdquo;
            </h1>
          </>
        ) : (
          <h1 className="mb-0 text-xl font-bold text-gray-900 md:text-3xl">
            Todos los productos
          </h1>
        )}
      </header>

      <ProductResults key={query} products={products} ranked={!!query} />
    </section>
  );
}

export default async function ProductosPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  const query = ((Array.isArray(q) ? q[0] : q) ?? "").trim().slice(0, 100);

  // El catálogo va completo en el HTML, sin Suspense, para que lo lean los bots
  // que no ejecutan JavaScript. La búsqueda es más lenta: muestra el esqueleto.
  if (!query) return <ProductsContent query="" />;

  return (
    <Suspense key={query} fallback={<ProductsSkeleton />}>
      <ProductsContent query={query} />
    </Suspense>
  );
}
