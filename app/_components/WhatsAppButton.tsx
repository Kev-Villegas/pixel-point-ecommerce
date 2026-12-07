"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "../_lib/utils";

const WHATSAPP_NUMBER = "543765414563";
const DEFAULT_MESSAGE = "¡Hola Pixel Point! Tengo una consulta.";

// Routes where the floating button would get in the way
const HIDDEN_PREFIXES = ["/checkout", "/protected", "/auth"];

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="currentColor"
      aria-hidden
      className={className}
    >
      <path d="M16.004 3C8.837 3 3.004 8.832 3.004 16c0 2.29.6 4.53 1.74 6.5L3 29l6.68-1.71A12.95 12.95 0 0 0 16.004 29C23.17 29 29 23.168 29 16S23.17 3 16.004 3Zm0 23.62c-1.98 0-3.92-.53-5.61-1.54l-.4-.24-3.96 1.02 1.06-3.86-.26-.4a10.56 10.56 0 0 1-1.63-5.6c0-5.86 4.77-10.62 10.63-10.62 5.85 0 10.61 4.76 10.61 10.62 0 5.85-4.76 10.62-10.61 10.62Zm5.83-7.95c-.32-.16-1.9-.94-2.19-1.04-.3-.11-.51-.16-.73.16-.21.32-.83 1.04-1.02 1.26-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.9-1.78-2.21-.19-.32-.02-.5.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.1-.21.05-.4-.03-.56-.08-.16-.72-1.74-.99-2.38-.26-.62-.52-.54-.72-.55h-.62c-.21 0-.56.08-.85.4-.29.32-1.11 1.09-1.11 2.66 0 1.57 1.14 3.08 1.3 3.3.16.21 2.24 3.42 5.43 4.8.76.33 1.35.52 1.81.67.76.24 1.45.21 2 .13.61-.09 1.9-.78 2.16-1.53.27-.75.27-1.39.19-1.53-.08-.13-.29-.21-.61-.37Z" />
    </svg>
  );
}

export default function WhatsAppButton() {
  const pathname = usePathname();
  const [href, setHref] = useState(
    `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(DEFAULT_MESSAGE)}`,
  );

  const isProductPage = /^\/productos\/\d+/.test(pathname);

  // On a product page, include the link so we know what they're asking about
  useEffect(() => {
    const message = isProductPage
      ? `¡Hola Pixel Point! Quiero consultar por este producto: ${window.location.href}`
      : DEFAULT_MESSAGE;
    setHref(
      `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`,
    );
  }, [pathname, isProductPage]);

  if (HIDDEN_PREFIXES.some((p) => pathname.startsWith(p))) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escribinos por WhatsApp"
      title="Escribinos por WhatsApp"
      className={cn(
        "fixed right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-black/20 transition-transform hover:scale-105 active:scale-95 md:bottom-6 md:right-6",
        // Product pages have a sticky buy bar on mobile: sit above it
        isProductPage
          ? "bottom-[calc(5.5rem+env(safe-area-inset-bottom))]"
          : "bottom-[calc(1rem+env(safe-area-inset-bottom))]",
      )}
    >
      <WhatsAppIcon className="h-8 w-8" />
    </a>
  );
}
