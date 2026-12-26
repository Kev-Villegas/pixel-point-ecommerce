import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProductById } from "@/app/_lib/products";
import { productJsonLd, serializeJsonLd } from "@/app/_utils/productJsonLd";
import ProductDetailsPage from "../_components/ProductDetailsPage";

type Props = { params: Promise<{ id: string }> };

const productUrl = (id: number) =>
  `${process.env.NEXT_PUBLIC_URL}/productos/${id}`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProductById((await params).id);
  if (!product) return { title: "Producto no encontrado - Pixel Point" };

  const title = `${product.name} - Pixel Point`;
  const image = product.images[0]?.url;

  return {
    title,
    description: product.description,
    openGraph: {
      title,
      description: product.description,
      url: productUrl(product.id),
      type: "website",
      images: image
        ? [{ url: image, width: 800, height: 600, alt: product.name }]
        : [],
    },
  };
}

export default async function ProductPage({ params }: Props) {
  const product = await getProductById((await params).id);
  if (!product) notFound();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            productJsonLd(product, productUrl(product.id)),
          ),
        }}
      />
      <ProductDetailsPage key={product.id} product={product} />
    </>
  );
}
