"use client";

import axios from "axios";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ProductBase } from "@/types/types";
import ProductCard from "@/app/_components/ProductCard";
import { SkeletonCard } from "./SkeletonCard";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface ProductCarouselProps {
  title: string;
  href?: string;
  initialProducts?: ProductBase[];
  sort?: "createdAt" | "mostSold" | "mostLiked";
  brand?: string;
  excludeId?: number;
}

export default function ProductList({
  title,
  href,
  initialProducts,
  sort,
  brand,
  excludeId,
}: ProductCarouselProps) {
  const [products, setProducts] = useState<ProductBase[]>(
    initialProducts || [],
  );
  const [isLoading, setIsLoading] = useState(!initialProducts);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (dir: "left" | "right") => {
    if (scrollRef.current) {
      const amount = scrollRef.current.offsetWidth * 0.8;
      scrollRef.current.scrollBy({
        left: dir === "left" ? -amount : amount,
        behavior: "smooth",
      });
    }
  };

  const updateScrollButtons = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 0);
      setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 1);
    }
  };

  useEffect(() => {
    if (initialProducts) return;

    const fetchData = async () => {
      try {
        let url = "/api/products";

        if (sort) {
          url += `?sort=${sort}`;
        } else if (brand) {
          url += `/related?brand=${encodeURIComponent(brand)}&excludeId=${excludeId}`;
        }

        const { data } = await axios.get<ProductBase[]>(url);
        setProducts(data);
      } catch (err) {
        console.error("Error al obtener productos:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [sort, brand, excludeId, initialProducts]);

  useEffect(() => {
    const ref = scrollRef.current;
    if (!ref) return;
    updateScrollButtons();
    ref.addEventListener("scroll", updateScrollButtons);
    window.addEventListener("resize", updateScrollButtons);
    return () => {
      ref.removeEventListener("scroll", updateScrollButtons);
      window.removeEventListener("resize", updateScrollButtons);
    };
  }, [products, isLoading]);

  if (!isLoading && products.length === 0) return null;

  return (
    <section className="relative py-5 md:py-8">
      <div className="mb-3 flex items-end justify-between gap-4 md:mb-5">
        <h2 className="text-lg font-bold text-gray-900 md:text-2xl">{title}</h2>
        {href && (
          <Link
            href={href}
            className="shrink-0 py-1 text-sm font-semibold text-blue-700 hover:underline"
          >
            Ver todos
          </Link>
        )}
      </div>

      <div className="relative">
        <button
          aria-label="Slide anterior"
          onClick={() => scroll("left")}
          className={`absolute -left-3 top-1/2 z-20 hidden -translate-y-1/2 rounded-full bg-white/90 p-2 shadow-lg backdrop-blur-md transition hover:bg-white ${
            canScrollLeft ? "md:flex" : ""
          }`}
        >
          <ChevronLeft />
        </button>

        <div
          ref={scrollRef}
          className="hide-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:snap-none md:gap-4 md:px-0"
        >
          {isLoading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="w-[44%] shrink-0 snap-start sm:w-[30%] md:w-[220px]"
                >
                  <SkeletonCard />
                </div>
              ))
            : products.map((product, i) => (
                <div
                  key={product.id}
                  className="w-[44%] shrink-0 snap-start sm:w-[30%] md:w-[220px]"
                >
                  <ProductCard {...product} priority={i < 2} />
                </div>
              ))}
        </div>

        <button
          aria-label="Slide siguiente"
          onClick={() => scroll("right")}
          className={`absolute -right-3 top-1/2 z-20 hidden -translate-y-1/2 rounded-full bg-white/90 p-2 shadow-lg backdrop-blur-md transition hover:bg-white ${
            canScrollRight ? "md:flex" : ""
          }`}
        >
          <ChevronRight />
        </button>
      </div>
    </section>
  );
}
