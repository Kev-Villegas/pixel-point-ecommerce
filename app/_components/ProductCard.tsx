"use client";
import axios from "axios";
import Link from "next/link";
import Image from "@/app/_components/AppImage";
import { useState } from "react";
import { useLikes } from "@/app/_hooks/useLikes";
import { useCartStore } from "@/store/useCartStore";
import { ProductBase, CartProduct } from "@/types/types";
import { BadgeCheck, Heart, Plus, Check } from "lucide-react";
import { fbq } from "../_utils/pixel";
import { useAuthModal } from "../_hooks/useAuthModal";
import { cn } from "../_lib/utils";

interface ProductCardProps extends ProductBase {
  onUnfavorite?: () => void;
  /** Mark the image as priority (above-the-fold cards only). */
  priority?: boolean;
  className?: string;
}

export default function ProductCard({
  onUnfavorite,
  priority = false,
  className,
  ...productProps
}: ProductCardProps) {
  const { id, name, brand, price, images, stock } = productProps;
  const { addProduct } = useCartStore();
  const [isAdding, setIsAdding] = useState(false);
  const { likedProductIds, mutate } = useLikes();
  const [likeLoading, setLikeLoading] = useState(false);
  const { openModal } = useAuthModal();

  const isLiked = likedProductIds.includes(id);
  const inStock = stock > 0;
  const href = `/productos/${id}`;

  const handleAddToCart = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (isAdding || !inStock) return;
    setIsAdding(true);
    const itemToAdd: CartProduct = {
      ...productProps,
      quantity: 1,
    };

    addProduct(itemToAdd);
    fbq("track", "AddToCart", {
      content_ids: [itemToAdd.id],
      value: itemToAdd.price,
      currency: "ARS",
    });
    setTimeout(() => setIsAdding(false), 1200);
  };

  const toggleLike = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (likeLoading) return;
    setLikeLoading(true);
    const prevLikedIds = [...likedProductIds];
    const newLikedIds = isLiked
      ? likedProductIds.filter((productId) => productId !== id)
      : [...likedProductIds, id];
    mutate(newLikedIds, false);

    try {
      if (isLiked) {
        await axios.delete(`/api/likes/${id}`);
        onUnfavorite?.();
      } else {
        await axios.post("/api/likes", { FavoriteProduct: id });
      }
      mutate();
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        openModal("signin");
      }
      mutate(prevLikedIds, false);
    } finally {
      setLikeLoading(false);
    }
  };

  return (
    <article
      className={cn(
        "product-card group relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm transition-shadow duration-200 hover:shadow-md",
        className,
      )}
    >
      {/* Image */}
      <div className="relative aspect-square w-full overflow-hidden bg-white">
        <Image
          src={images[0]?.url ?? "/placeholder.png"}
          alt={name}
          fill
          sizes="(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 240px"
          priority={priority}
          className={cn(
            "object-contain p-3 transition-transform duration-500 ease-out md:group-hover:scale-105",
            !inStock && "opacity-50 grayscale",
          )}
        />

        {!inStock && (
          <span className="absolute left-2 top-2 rounded-full bg-gray-900/80 px-2 py-0.5 text-[11px] font-semibold text-white">
            Sin stock
          </span>
        )}

        <button
          type="button"
          onClick={toggleLike}
          disabled={likeLoading}
          title={isLiked ? "Eliminar de favoritos" : "Agregar a favoritos"}
          aria-label={isLiked ? "Eliminar de favoritos" : "Agregar a favoritos"}
          aria-pressed={isLiked}
          className="absolute right-1.5 top-1.5 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur transition active:scale-90"
        >
          <Heart
            className={cn(
              "h-[18px] w-[18px] transition-colors duration-200",
              isLiked ? "fill-red-500 text-red-500" : "text-gray-500",
            )}
          />
        </button>
      </div>

      {/* Info */}
      <div className="flex flex-1 flex-col gap-1 border-t border-gray-100 p-2.5 sm:p-3">
        {brand && (
          <p className="flex items-center gap-1 truncate text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {brand}
            <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-blue-600" />
          </p>
        )}

        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-medium leading-5 text-gray-900">
          {/* Stretched link: the whole card is clickable, buttons stay on top */}
          <Link
            href={href}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
          >
            {name}
          </Link>
        </h3>

        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          {inStock ? (
            <p className="text-base font-bold leading-none text-gray-900 sm:text-lg">
              ${price.toLocaleString("es-AR")}
            </p>
          ) : (
            <p className="text-sm font-medium text-red-600">Agotado</p>
          )}

          {inStock && (
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={isAdding}
              aria-label="Añadir al carrito"
              title="Añadir al carrito"
              className={cn(
                "relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white shadow-sm transition active:scale-90",
                isAdding ? "bg-emerald-600" : "bg-primary hover:bg-primary/90",
              )}
            >
              {isAdding ? (
                <Check className="h-[18px] w-[18px]" />
              ) : (
                <Plus className="h-5 w-5" />
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
