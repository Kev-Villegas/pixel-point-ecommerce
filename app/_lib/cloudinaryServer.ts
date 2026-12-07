import { v2 as cloudinary } from "cloudinary";

// Mismo preset que usa el botón de subida del admin.
const UPLOAD_PRESET = process.env.CLOUDINARY_UPLOAD_PRESET || "pixelimages";

let configured = false;

function ensureConfigured() {
  if (configured) return;
  const cloud_name = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const api_key = process.env.CLOUDINARY_API_KEY;
  const api_secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud_name || !api_key || !api_secret) {
    throw new Error("Falta la configuración de Cloudinary en el servidor");
  }
  cloudinary.config({ cloud_name, api_key, api_secret, secure: true });
  configured = true;
}

export function isCloudinaryUrl(url: string): boolean {
  try {
    return new URL(url).hostname === "res.cloudinary.com";
  } catch {
    return false;
  }
}

/** Sube una imagen a partir de una URL pública. Cloudinary la descarga. */
export async function uploadImageFromUrl(url: string): Promise<string> {
  if (isCloudinaryUrl(url)) return url;
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`URL de imagen inválida: ${url}`);
  }
  ensureConfigured();
  const result = await cloudinary.uploader.upload(url, {
    upload_preset: UPLOAD_PRESET,
    resource_type: "image",
  });
  return result.secure_url;
}

/** Sube varias imágenes en orden. Devuelve las subidas y las que fallaron. */
export async function uploadImages(urls: string[]) {
  const results = await Promise.allSettled(urls.map(uploadImageFromUrl));
  const uploaded: string[] = [];
  const failed: { url: string; error: string }[] = [];
  results.forEach((r, i) => {
    if (r.status === "fulfilled") uploaded.push(r.value);
    else
      failed.push({
        url: urls[i],
        error: r.reason instanceof Error ? r.reason.message : String(r.reason),
      });
  });
  return { uploaded, failed };
}

function publicIdFromUrl(url: string): string | null {
  const match = url.match(/upload\/(?:v\d+\/)?([^.]+)/);
  return match ? match[1] : null;
}

/** Borra imágenes de Cloudinary. Los errores se registran y no se propagan. */
export async function deleteImages(urls: string[]): Promise<void> {
  const ids = urls
    .filter(isCloudinaryUrl)
    .map(publicIdFromUrl)
    .filter((id): id is string => Boolean(id));
  if (ids.length === 0) return;
  ensureConfigured();
  await Promise.all(
    ids.map((id) =>
      cloudinary.uploader.destroy(id).catch((error) => {
        console.error(`No se pudo borrar ${id} de Cloudinary`, error);
      }),
    ),
  );
}
