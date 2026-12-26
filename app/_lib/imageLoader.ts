const CLOUDINARY_UPLOAD =
  /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;

/**
 * Loader de next/image, usado por AppImage. Evita el optimizador de Vercel, que tiene un
 * cupo mensual de transformaciones y responde 402 al agotarse.
 *
 * Cloudinary redimensiona y elige el formato de sus propias imágenes. El resto
 * (archivos de /public y CDN del proveedor) se sirve tal cual, así que los
 * archivos de /public tienen que estar comprimidos de antemano.
 */
export default function imageLoader({
  src,
  width,
}: {
  src: string;
  width: number;
}): string {
  const match = src.match(CLOUDINARY_UPLOAD);
  if (!match) return src;
  return `${match[1]}f_auto,q_auto,c_limit,w_${width}/${match[2]}`;
}
