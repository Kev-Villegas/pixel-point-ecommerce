"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";

export default function ProductsError({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error("Error al cargar productos:", error);
  }, [error]);

  return (
    <section className="mx-auto flex min-h-[60vh] flex-col items-center justify-center px-4 py-8 text-center">
      <p className="text-base text-red-600">
        Ocurrió un error al buscar los productos.
      </p>
      <button
        onClick={() =>
          startTransition(() => {
            router.refresh();
            reset();
          })
        }
        className="mt-4 h-11 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground"
      >
        Reintentar
      </button>
    </section>
  );
}
