import { test, expect } from "@playwright/test";
import {
  searchProducts,
  type SearchableProduct,
} from "../app/_utils/productSearch";

const make = (
  id: number,
  name: string,
  brand: string,
  category = "SMARTPHONE",
  extra: Partial<SearchableProduct> = {},
): SearchableProduct => ({
  id,
  name,
  brand,
  category,
  description: "",
  stock: 1,
  price: 1000 * id,
  ...extra,
});

const catalog = [
  make(
    1,
    "Joystick Sony DualSense CFI-ZCT1W Wireless para PS5 - Negro",
    "Sony",
    "ACCESSORY",
  ),
  make(
    2,
    "Consola Nintendo Switch 2 256GB (Versión USA)",
    "Nintendo",
    "CONSOLE",
  ),
  make(
    3,
    "Consola Sony PlayStation 5 Slim CFI-2115A 4K 1TB SSD",
    "Sony",
    "CONSOLE",
    {
      description: "El joystick DualSense con respuesta háptica.",
    },
  ),
  make(4, 'Apple iPhone 17 A3520 HN 256GB 8GB RAM Pantalla 6.3"', "Apple"),
  make(5, 'Apple iPhone 17 Pro Max A3257 256GB eSIM Pantalla 6.9"', "Apple"),
  make(6, "Smartphone Samsung Galaxy A17 SM-A175F 128GB 4GB RAM", "SAMSUNG"),
  make(7, "Smartphone Samsung Galaxy S26 Ultra 5G 512GB 12GB RAM", "SAMSUNG"),
  make(8, 'Smartphone Xiaomi Redmi 15C Global 128GB Pantalla 6.9"', "XIAOMI"),
  make(9, "Smartphone Motorola Moto G06 XT2535-2 128GB 4GB RAM", "Motorola"),
  make(10, "Auricular Apple AirPods Pro 3 Wireless", "Apple", "ACCESSORY"),
  make(
    11,
    "Smartphone Samsung Galaxy A17 5G 256GB 8GB RAM",
    "SAMSUNG",
    "SMARTPHONE",
    {
      stock: 0,
    },
  ),
];

const ids = (query: string) => searchProducts(catalog, query).map((p) => p.id);

for (const query of [
  "ps5",
  "PS 5",
  "ps-5",
  "play 5",
  "play5",
  "playstation 5",
  "playstation5",
  "Play Station 5",
  "plastation 5",
  "consola ps5",
  "ps5 slim",
]) {
  test(`"${query}" muestra primero la PlayStation 5`, () => {
    expect(ids(query)[0]).toBe(3);
  });
}

test("ps5 también muestra los accesorios, después de la consola", () => {
  expect(ids("ps5")).toEqual([3, 1]);
});

test("joystick ps5 muestra primero el joystick", () => {
  expect(ids("joystick ps5")[0]).toBe(1);
  expect(ids("control ps5")[0]).toBe(1);
});

test("encuentra modelos escritos pegados o separados", () => {
  expect(ids("iphone17")).toEqual([4, 5]);
  expect(ids("iphone 17 promax")).toEqual([5]);
  expect(ids("samsung a 17")).toEqual([6, 11]);
  expect(ids("galaxya17")).toEqual([6, 11]);
  expect(ids("redmi 15")).toEqual([8]);
  expect(ids("moto g 06")).toEqual([9]);
});

test("tolera errores de tipeo", () => {
  expect(ids("sansung a17")).toEqual([6, 11]);
  expect(ids("motorolla")).toEqual([9]);
  expect(ids("nintedo")).toEqual([2]);
});

test("no confunde números de modelo con memoria o pulgadas", () => {
  expect(ids("redmi 9 128gb")[0]).toBe(8);
  expect(searchProducts([catalog[3]], "iphone 8")).toHaveLength(1);
  expect(ids("samsung 512")).toEqual([7]);
});

test("entiende categorías y palabras genéricas", () => {
  expect(ids("celulares baratos")).toHaveLength(7);
  expect(ids("auriculares")).toEqual([10]);
  expect(ids("ofertas")).toHaveLength(catalog.length);
});

test("con igual coincidencia, los celulares van antes que los accesorios", () => {
  expect(ids("apple")).toEqual([4, 5, 10]);
  const buds = make(1, "Auricular Xiaomi Redmi Buds 6", "XIAOMI", "ACCESSORY");
  const found = searchProducts([buds, catalog[7]], "redmi");
  expect(found.map((p) => p.id)).toEqual([8, 1]);
});

test("si nada coincide del todo, ofrece lo más parecido", () => {
  const drone = make(12, "Dron DJI Mini 5 Pro", "DJI", "DRONE");
  const found = searchProducts([drone, ...catalog], "ps5 pro");
  expect(found.map((p) => p.id)).toEqual([3, 1]);
  expect(ids("heladera")).toEqual([]);
});
