import Link from "next/link";

export default function NotFound() {
  return (
    <section className="flex min-h-[50vh] flex-col items-center justify-center px-4 text-center">
      <h1 className="text-lg font-medium">No encontramos lo que buscabas</h1>
      <Link
        href="/productos"
        className="mt-4 flex h-11 items-center rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground"
      >
        Ver todos los productos
      </Link>
    </section>
  );
}
