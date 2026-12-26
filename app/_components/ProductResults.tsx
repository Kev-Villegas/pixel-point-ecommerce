"use client";

import { useMemo, useState } from "react";
import { FilterX } from "lucide-react";
import ProductCard from "@/app/_components/ProductCard";
import ProductGrid from "@/app/_components/ProductGrid";
import FilterProductsBy from "@/app/brands/_components/FilterProductsBy";
import { useFilterStore } from "@/store/useFilterStore";
import { sortProducts } from "@/app/_utils/sortProducts";
import { cn } from "@/app/_lib/utils";
import { ProductBase } from "@/types/types";

interface ProductResultsProps {
  products: ProductBase[];
  /** Show brand chips to narrow results (hidden when there is a single brand). */
  showBrandFilter?: boolean;
  /** Products come sorted by relevance: keep that order until the user picks another. */
  ranked?: boolean;
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "h-9 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-sm font-medium transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-gray-200 bg-white text-gray-700 active:bg-gray-100",
      )}
    >
      {children}
    </button>
  );
}

export default function ProductResults({
  products,
  showBrandFilter = true,
  ranked = false,
}: ProductResultsProps) {
  const { selectedOption, selectedFilter } = useFilterStore();
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [brand, setBrand] = useState<string | null>(null);
  const [byRelevance, setByRelevance] = useState(ranked);

  const brands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      if (!p.brand) continue;
      counts.set(p.brand, (counts.get(p.brand) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
  }, [products]);

  const hasOutOfStock = products.some((p) => p.stock < 1);

  const visible = useMemo(() => {
    const filtered = products.filter(
      (p) => (!onlyInStock || p.stock > 0) && (!brand || p.brand === brand),
    );
    if (byRelevance) return filtered;
    return sortProducts(filtered, selectedFilter, selectedOption);
  }, [
    products,
    onlyInStock,
    brand,
    byRelevance,
    selectedFilter,
    selectedOption,
  ]);

  const hasActiveFilters = onlyInStock || brand !== null;
  const clearFilters = () => {
    setOnlyInStock(false);
    setBrand(null);
  };

  return (
    <div>
      {/* Toolbar */}
      <div className="mb-4 flex items-center gap-2">
        <div className="hide-scrollbar -mx-4 flex flex-1 items-center gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {hasOutOfStock && (
            <Chip
              active={onlyInStock}
              onClick={() => setOnlyInStock((v) => !v)}
            >
              Con stock
            </Chip>
          )}
          {showBrandFilter &&
            brands.length > 1 &&
            brands.map((b) => (
              <Chip
                key={b}
                active={brand === b}
                onClick={() => setBrand((cur) => (cur === b ? null : b))}
              >
                {b}
              </Chip>
            ))}
        </div>
        <FilterProductsBy
          relevance={
            ranked
              ? { active: byRelevance, onChange: setByRelevance }
              : undefined
          }
        />
      </div>

      <p className="mb-3 text-sm text-muted-foreground" aria-live="polite">
        {visible.length} {visible.length === 1 ? "producto" : "productos"}
      </p>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center">
          <FilterX className="mb-3 h-8 w-8 text-muted-foreground" />
          <p className="font-medium text-gray-800">
            Ningún producto coincide con los filtros
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 h-10 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      ) : (
        <ProductGrid>
          {visible.map((product, i) => (
            <ProductCard key={product.id} {...product} priority={i < 4} />
          ))}
        </ProductGrid>
      )}
    </div>
  );
}
