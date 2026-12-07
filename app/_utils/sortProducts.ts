type Sortable = { name: string; price: number; stock: number };

/**
 * Sorts products by the selected criteria, always pushing out-of-stock
 * items to the end so shoppers see what they can buy first.
 */
export function sortProducts<T extends Sortable>(
  products: T[],
  filterBy: "price" | "name",
  order: "asc" | "desc",
): T[] {
  return [...products].sort((a, b) => {
    const aIn = a.stock > 0 ? 0 : 1;
    const bIn = b.stock > 0 ? 0 : 1;
    if (aIn !== bIn) return aIn - bIn;

    if (filterBy === "price") {
      return order === "asc" ? a.price - b.price : b.price - a.price;
    }
    return order === "asc"
      ? a.name.localeCompare(b.name)
      : b.name.localeCompare(a.name);
  });
}
