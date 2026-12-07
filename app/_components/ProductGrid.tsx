import { cn } from "@/app/_lib/utils";
import { SkeletonCard } from "./SkeletonCard";

/**
 * Mobile-first product grid: 2 columns on phones, growing with the viewport.
 */
export default function ProductGrid({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <ProductGrid>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </ProductGrid>
  );
}
