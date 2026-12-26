"use client";

import { ArrowUpDown } from "lucide-react";
import { useFilterStore } from "@/store/useFilterStore";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/_components/ui/select";
import { cn } from "@/app/_lib/utils";

interface FilterProductsByProps {
  onChange?: (order: "asc" | "desc", filterBy: "price" | "name") => void;
  className?: string;
  /** Adds a "Más relevantes" option, used for search results. */
  relevance?: { active: boolean; onChange: (active: boolean) => void };
}

export default function FilterProductsBy({
  onChange,
  className,
  relevance,
}: FilterProductsByProps) {
  const { selectedOption, selectedFilter, setFilter } = useFilterStore();

  const handleChange = (value: string) => {
    relevance?.onChange(value === "relevance");
    if (value === "relevance") return;

    const [filterBy, order] = value.split("-") as [
      "price" | "name",
      "asc" | "desc",
    ];
    setFilter(filterBy, order);
    onChange?.(order, filterBy);
  };

  return (
    <Select
      value={
        relevance?.active ? "relevance" : `${selectedFilter}-${selectedOption}`
      }
      onValueChange={handleChange}
    >
      <SelectTrigger
        aria-label="Ordenar por"
        className={cn(
          "h-9 w-auto shrink-0 gap-1.5 rounded-full border-gray-200 bg-white px-3 text-sm font-medium shadow-none",
          className,
        )}
      >
        <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
        <SelectValue placeholder="Ordenar" />
      </SelectTrigger>
      <SelectContent align="end">
        {relevance && <SelectItem value="relevance">Más relevantes</SelectItem>}
        <SelectItem value="price-asc">Menor precio</SelectItem>
        <SelectItem value="price-desc">Mayor precio</SelectItem>
        <SelectItem value="name-asc">Nombre: A - Z</SelectItem>
        <SelectItem value="name-desc">Nombre: Z - A</SelectItem>
      </SelectContent>
    </Select>
  );
}
