type JsonLdProduct = {
  id: number;
  name: string;
  description: string;
  brand: string;
  price: number;
  stock: number;
  images: { url: string }[];
  properties?: { model?: string | null; color?: string | null } | null;
};

/** Datos estructurados schema.org/Product para buscadores y asistentes de IA. */
export function productJsonLd(product: JsonLdProduct, url: string) {
  const inStock = product.stock > 0;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    sku: String(product.id),
    url,
    image: product.images.map((image) => image.url),
    ...(product.brand && {
      brand: { "@type": "Brand", name: product.brand },
    }),
    ...(product.properties?.model && { model: product.properties.model }),
    ...(product.properties?.color && { color: product.properties.color }),
    offers: {
      "@type": "Offer",
      url,
      availability: inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      // La tienda no muestra el precio de lo agotado: acá tampoco.
      ...(inStock && { price: product.price, priceCurrency: "ARS" }),
    },
  };
}

/** Serializa para un <script>: escapa "<" para que el texto no pueda cerrarlo. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
