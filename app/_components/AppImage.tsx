"use client";

import Image, { type ImageProps } from "next/image";
import imageLoader from "@/app/_lib/imageLoader";

/**
 * Usar siempre en lugar de next/image: con `loader: "custom"` en
 * next.config.ts, una imagen sin loader falla en vez de gastar cupo de Vercel.
 */
export default function AppImage(props: Omit<ImageProps, "loader">) {
  return <Image {...props} loader={imageLoader} />;
}
