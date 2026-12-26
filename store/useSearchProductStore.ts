import axios from "axios";
import { create } from "zustand";
import { Product, Image } from "@prisma/client";

type ProductWithImages = Product & {
  images: Image[];
};

interface SearchProductStore {
  searchResults: ProductWithImages[];
  isSearching: boolean;
  searchTerm: string;
  handleSearch: (query: string) => Promise<void>;
}

export const useSearchProductStore = create<SearchProductStore>((set) => {
  // Responses can arrive out of order while typing: only the last one counts.
  let lastRequest = 0;

  const handleSearch = async (query: string) => {
    const request = ++lastRequest;

    if (query.trim() === "") {
      set({ searchResults: [], isSearching: false });
      return;
    }

    set({ isSearching: true });

    try {
      const response = await axios.get<ProductWithImages[]>(
        "/api/products/search",
        {
          params: { q: query },
        },
      );

      if (request !== lastRequest) return;
      set({ searchResults: response.data, isSearching: false });
    } catch (error) {
      if (request !== lastRequest) return;
      console.error("Error al buscar productos:", error);
      set({ searchResults: [], isSearching: false });
    }
  };

  return {
    searchResults: [],
    isSearching: false,
    searchTerm: "",
    handleSearch,
  };
});
