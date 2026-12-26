"use client";
import { User, ChevronDown } from "lucide-react";
import Link from "next/link";
import CartInfo from "./navbar/CartInfo";
import SearchInput from "./navbar/SearchInput";
import UserDropDownMenu from "./UserDropDownMenu";
import BurgerButton from "./BurgerButton";
import Image from "@/app/_components/AppImage";
import { useSession } from "next-auth/react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/app/_components/ui/dropdown-menu";
import { useAuthModal } from "@/app/_hooks/useAuthModal";
import { PRODUCT_CATEGORIES } from "../_utils/categories";

export default function Header() {
  const { openModal } = useAuthModal();
  const { data: session } = useSession();

  const userButton =
    session && session.user?.email ? (
      <UserDropDownMenu session={session} />
    ) : (
      <button
        type="button"
        onClick={() => openModal("signin")}
        className="flex h-10 w-10 items-center justify-center rounded-full text-gray-800 transition-colors hover:bg-gray-100 hover:text-primary"
        aria-label="Iniciar sesión"
      >
        <User className="h-6 w-6" />
      </button>
    );

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="mx-auto w-full max-w-screen-2xl px-4 md:px-10">
        {/* Top row */}
        <div className="flex items-center gap-2 py-2 md:gap-6 md:py-3">
          <div className="-ml-2 md:hidden">
            <BurgerButton />
          </div>

          <Link href="/" aria-label="Pixel Point - Inicio" className="shrink-0">
            <Image
              src="/logo.svg"
              alt="Pixel Point"
              width={90}
              height={36}
              priority
              className="h-8 w-auto md:h-9"
            />
          </Link>

          {/* Desktop search inline */}
          <div className="hidden flex-1 md:block md:max-w-2xl">
            <SearchInput />
          </div>

          <div className="ml-auto flex items-center gap-1">
            {userButton}
            <CartInfo />
          </div>
        </div>

        {/* Mobile search: full width, always visible */}
        <div className="pb-3 md:hidden">
          <SearchInput />
        </div>

        {/* Desktop category nav */}
        <nav className="hidden items-center gap-6 pb-3 text-sm font-medium text-gray-700 md:flex">
          {PRODUCT_CATEGORIES.filter((c) => c.brands.length > 0).map(
            (category) => (
              <DropdownMenu key={category.name}>
                <DropdownMenuTrigger className="flex items-center gap-1 hover:text-primary focus:outline-none">
                  {category.name} <ChevronDown className="h-4 w-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  {category.brands.map((brand) => (
                    <DropdownMenuItem key={brand} asChild>
                      <Link
                        href={`/brands/${brand}`}
                        className="w-full cursor-pointer hover:bg-gray-100"
                      >
                        {brand}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ),
          )}
          <Link href="/productos" className="hover:text-primary">
            Ver todo
          </Link>
        </nav>
      </div>
    </header>
  );
}
