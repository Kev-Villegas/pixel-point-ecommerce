import { test, expect } from "@playwright/test";
import imageLoader from "../app/_lib/imageLoader";

test("redimensiona las imágenes de Cloudinary en Cloudinary", () => {
  expect(
    imageLoader({
      src: "https://res.cloudinary.com/demo/image/upload/v123/pixelpoint/foto.jpg",
      width: 384,
    }),
  ).toBe(
    "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_384/v123/pixelpoint/foto.jpg",
  );
});

test("sirve sin cambios las imágenes locales y del proveedor", () => {
  for (const src of [
    "/banner/iphone.webp",
    "/logo.svg",
    "https://cdn.atacadoconnect.com/produtos/1/foto.webp",
  ]) {
    expect(imageLoader({ src, width: 384 })).toBe(src);
  }
});
