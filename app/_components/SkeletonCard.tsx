import { Skeleton } from "@/app/_components/ui/skeleton";

export function SkeletonCard() {
  return (
    <div className="flex w-full flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white">
      <Skeleton className="aspect-square w-full rounded-none" />
      <div className="flex flex-col gap-2 border-t border-gray-100 p-2.5 sm:p-3">
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
        <div className="flex items-end justify-between pt-1">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-9 w-9 rounded-full" />
        </div>
      </div>
    </div>
  );
}
