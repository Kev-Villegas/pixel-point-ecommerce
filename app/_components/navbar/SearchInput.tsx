"use client";
import { useSearchProductStore } from "@/store/useSearchProductStore";
import debounce from "lodash.debounce";
import { Search, X } from "lucide-react";
import Image from "@/app/_components/AppImage";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useEffect, useMemo, useRef, useState } from "react";

export default function SearchInput() {
  const [searchTerm, setSearchTerm] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const { searchResults, handleSearch } = useSearchProductStore();
  const router = useRouter();
  const pathname = usePathname();
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep the box in sync with the current search when landing on /productos
  useEffect(() => {
    if (pathname === "/productos") {
      const q = new URLSearchParams(window.location.search).get("q") ?? "";
      setSearchTerm(q);
    } else {
      setSearchTerm("");
      handleSearch("");
    }
  }, [pathname, handleSearch]);

  const handleFocus = () => setShowSuggestions(true);
  const handleBlur = () => setTimeout(() => setShowSuggestions(false), 200);

  const debouncedSearch = useMemo(
    () =>
      debounce((query: string) => {
        handleSearch(query);
      }, 300),
    [handleSearch],
  );

  useEffect(() => () => debouncedSearch.cancel(), [debouncedSearch]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchTerm(value);
    setShowSuggestions(true);
    debouncedSearch(value);
  };

  const clear = () => {
    setSearchTerm("");
    debouncedSearch.cancel();
    handleSearch("");
    inputRef.current?.focus();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);
    // Close the on-screen keyboard on mobile
    inputRef.current?.blur();
    const trimmed = searchTerm.trim();
    router.push(
      trimmed ? `/productos?q=${encodeURIComponent(trimmed)}` : "/productos",
    );
  };

  const suggestions = searchResults.slice(0, 6);

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      className="relative w-full"
      action="/productos"
    >
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <input
        ref={inputRef}
        type="search"
        name="q"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        placeholder="Buscar celulares, consolas, marcas..."
        aria-label="Buscar productos"
        value={searchTerm}
        onChange={handleInputChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        className="mb-0 h-11 w-full rounded-full border border-gray-200 bg-gray-100 py-0 pl-10 pr-10 text-base text-gray-900 outline-none transition-colors placeholder:text-gray-500 focus:border-gray-300 focus:bg-white focus:ring-2 focus:ring-primary/10 md:h-10 md:text-sm [&::-webkit-search-cancel-button]:hidden"
      />
      {searchTerm && (
        <button
          type="button"
          onClick={clear}
          aria-label="Borrar búsqueda"
          className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-gray-500 active:bg-gray-200"
        >
          <X className="h-4 w-4" />
        </button>
      )}

      {showSuggestions && searchTerm.trim() && suggestions.length > 0 && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xl">
          <ul className="max-h-[60vh] overflow-y-auto py-1">
            {suggestions.map((product) => (
              <li key={product.id}>
                <Link
                  href={`/productos/${product.id}`}
                  onClick={() => setShowSuggestions(false)}
                  className="flex items-center gap-3 px-4 py-2.5 transition-colors active:bg-gray-100 md:hover:bg-gray-50"
                >
                  <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-white">
                    <Image
                      src={product.images[0]?.url || "/placeholder.png"}
                      fill
                      sizes="44px"
                      alt=""
                      className="object-contain"
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="line-clamp-1 text-sm font-medium text-gray-800">
                      {product.name}
                    </span>
                    <span className="text-sm font-semibold text-gray-900">
                      {product.stock > 0
                        ? `$${product.price.toLocaleString("es-AR")}`
                        : "Sin stock"}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <button
            type="submit"
            className="w-full border-t border-gray-100 bg-gray-50 px-4 py-3 text-center text-sm font-semibold text-primary active:bg-gray-100"
          >
            Ver todos los resultados ({searchResults.length})
          </button>
        </div>
      )}
    </form>
  );
}
