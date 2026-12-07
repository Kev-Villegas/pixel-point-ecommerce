"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import ProductCard from "@/app/_components/ProductCard";
import ProductGrid, {
  ProductGridSkeleton,
} from "@/app/_components/ProductGrid";
import { useFavorites } from "@/app/_hooks/useFavorites";
import LoginRequired from "@/app/_components/auth/LoginRequired";

function Title() {
  return (
    <h1 className="mb-4 text-xl font-bold text-gray-900 md:text-3xl">
      Mis favoritos
    </h1>
  );
}

function FavoritesContent() {
  const { favorites, isLoading, error, mutate } = useFavorites();

  if (isLoading) {
    return (
      <section className="mx-auto w-full max-w-screen-2xl px-4 py-5 md:px-10 md:py-8">
        <Title />
        <ProductGridSkeleton count={6} />
      </section>
    );
  }

  if (error) {
    return (
      <section className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-8 text-center">
        <p className="text-red-600">Error cargando favoritos.</p>
        <button
          onClick={() => mutate()}
          className="mt-4 h-11 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground"
        >
          Reintentar
        </button>
      </section>
    );
  }

  if (favorites.length === 0) {
    return (
      <section className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-8 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white shadow-sm">
          <Heart className="h-8 w-8 text-muted-foreground" />
        </div>
        <h1 className="mb-1 text-xl font-bold text-gray-900">
          Todavía no tenés favoritos
        </h1>
        <p className="max-w-xs text-sm text-muted-foreground">
          Tocá el corazón de un producto para guardarlo acá.
        </p>
        <Link
          href="/productos"
          className="mt-6 flex h-11 items-center rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground"
        >
          Explorar productos
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-screen-2xl px-4 py-5 md:px-10 md:py-8">
      <Title />
      <ProductGrid>
        {favorites.map((product) => (
          <ProductCard
            key={product.id}
            {...product}
            onUnfavorite={() => {
              mutate((prev) => prev?.filter((p) => p.id !== product.id), false);
            }}
          />
        ))}
      </ProductGrid>
    </section>
  );
}

export default function FavoritesPage() {
  return (
    <LoginRequired
      title="Iniciá sesión para ver tus favoritos"
      description="Guardá los productos que te gustan y encontralos rápido desde cualquier dispositivo."
    >
      <FavoritesContent />
    </LoginRequired>
  );
}
