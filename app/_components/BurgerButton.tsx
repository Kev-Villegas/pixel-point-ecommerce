"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  Flame,
  Heart,
  LayoutGrid,
  LogOut,
  Menu,
  Shield,
  Package,
  Sparkles,
  ThumbsUp,
  X,
} from "lucide-react";
import Link from "next/link";
import Image from "@/app/_components/AppImage";
import { signOut, useSession } from "next-auth/react";
import { PRODUCT_CATEGORIES } from "../_utils/categories";
import { useAuthModal } from "../_hooks/useAuthModal";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";

const QUICK_LINKS = [
  { href: "/productos", label: "Todos los productos", icon: LayoutGrid },
  {
    href: "/productos/categoria/novedades",
    label: "Novedades",
    icon: Sparkles,
  },
  {
    href: "/productos/categoria/masvendidos",
    label: "Más vendidos",
    icon: Flame,
  },
  {
    href: "/productos/categoria/masgustados",
    label: "Más gustados",
    icon: ThumbsUp,
  },
];

const ACCOUNT_LINKS = [
  { href: "/favorites", label: "Mis favoritos", icon: Heart },
  { href: "/orders", label: "Mis pedidos", icon: Package },
];

export default function BurgerButton() {
  const [isOpen, setIsOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const pathname = usePathname();
  const { data: session } = useSession();
  const { openModal } = useAuthModal();
  const user = session?.user?.email ? session.user : null;
  const userName = user?.name || user?.email?.split("@")[0] || "";

  // Close on navigation
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  // Lock page scroll while open
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setIsOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen]);

  const close = () => setIsOpen(false);
  const openAuth = (view: "signin" | "signup") => {
    close();
    openModal(view);
  };
  const categories = PRODUCT_CATEGORIES.filter((c) => c.brands.length > 0);

  return (
    <>
      <button
        className="flex h-10 w-10 items-center justify-center rounded-full text-gray-800 active:bg-gray-100"
        onClick={() => setIsOpen(true)}
        aria-label="Abrir menú"
        aria-expanded={isOpen}
      >
        <Menu className="h-6 w-6" />
      </button>

      {isOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-50 md:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Menú"
          >
            <div
              className="absolute inset-0 bg-black/40 animate-in fade-in-0"
              onClick={close}
              aria-hidden
            />
            <aside className="absolute inset-y-0 left-0 flex w-[85%] max-w-sm flex-col bg-white shadow-xl duration-200 animate-in slide-in-from-left">
              <div className="flex items-center justify-between border-b px-4 py-3">
                <Link href="/" onClick={close} aria-label="Inicio">
                  <Image
                    src="/logo.svg"
                    alt="Pixel Point"
                    width={80}
                    height={32}
                    className="h-8 w-auto"
                  />
                </Link>
                <button
                  className="flex h-10 w-10 items-center justify-center rounded-full text-gray-700 active:bg-gray-100"
                  onClick={close}
                  aria-label="Cerrar menú"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>

              {user ? (
                <div className="flex items-center gap-3 border-b bg-gray-50 px-4 py-3">
                  <Avatar className="h-10 w-10">
                    <AvatarImage
                      src={user.image || ""}
                      referrerPolicy="no-referrer"
                      alt={userName}
                    />
                    <AvatarFallback>
                      {userName.charAt(0).toUpperCase() || "U"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-900">
                      Hola, {userName}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {user.email}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="border-b bg-gray-50 px-4 py-4">
                  <p className="mb-3 text-sm text-gray-700">
                    Ingresá para ver tus pedidos y guardar favoritos.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => openAuth("signin")}
                      className="h-10 flex-1 rounded-full bg-primary text-sm font-medium text-primary-foreground"
                    >
                      Iniciar sesión
                    </button>
                    <button
                      type="button"
                      onClick={() => openAuth("signup")}
                      className="h-10 flex-1 rounded-full border border-gray-300 bg-white text-sm font-medium text-gray-700"
                    >
                      Crear cuenta
                    </button>
                  </div>
                </div>
              )}
              <nav className="flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
                <ul className="py-2">
                  {QUICK_LINKS.map(({ href, label, icon: Icon }) => (
                    <li key={href}>
                      <Link
                        href={href}
                        onClick={close}
                        className="flex h-12 items-center gap-3 px-4 text-[15px] font-medium text-gray-800 active:bg-gray-100"
                      >
                        <Icon className="h-5 w-5 text-gray-500" />
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>

                <p className="px-4 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Categorías
                </p>
                <ul className="pb-2">
                  {categories.map((category) => {
                    const isExpanded = expanded === category.name;
                    return (
                      <li key={category.name}>
                        <button
                          type="button"
                          onClick={() =>
                            setExpanded(isExpanded ? null : category.name)
                          }
                          aria-expanded={isExpanded}
                          className="flex h-12 w-full items-center justify-between px-4 text-[15px] font-medium text-gray-800 active:bg-gray-100"
                        >
                          {category.name}
                          <ChevronDown
                            className={`h-5 w-5 text-gray-400 transition-transform ${
                              isExpanded ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                        {isExpanded && (
                          <div className="flex flex-wrap gap-2 px-4 pb-3">
                            {category.brands.map((brand) => (
                              <Link
                                key={brand}
                                href={`/brands/${brand}`}
                                onClick={close}
                                className="flex h-9 items-center rounded-full border border-gray-200 px-3.5 text-sm text-gray-700 active:bg-gray-100"
                              >
                                {brand}
                              </Link>
                            ))}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {user && (
                  <div className="border-t py-2">
                    {ACCOUNT_LINKS.map(({ href, label, icon: Icon }) => (
                      <Link
                        key={href}
                        href={href}
                        onClick={close}
                        className="flex h-12 items-center gap-3 px-4 text-[15px] font-medium text-gray-800 active:bg-gray-100"
                      >
                        <Icon className="h-5 w-5 text-gray-500" />
                        {label}
                      </Link>
                    ))}
                    {user.role === "ADMIN" && (
                      <Link
                        href="/protected/dashboard"
                        onClick={close}
                        className="flex h-12 items-center gap-3 px-4 text-[15px] font-medium text-gray-800 active:bg-gray-100"
                      >
                        <Shield className="h-5 w-5 text-gray-500" />
                        Dashboard
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => signOut({ callbackUrl: "/" })}
                      className="flex h-12 w-full items-center gap-3 px-4 text-[15px] font-medium text-red-600 active:bg-red-50"
                    >
                      <LogOut className="h-5 w-5" />
                      Cerrar sesión
                    </button>
                  </div>
                )}
              </nav>
            </aside>
          </div>,
          document.body,
        )}
    </>
  );
}
