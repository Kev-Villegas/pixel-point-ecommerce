import { test, expect } from "@playwright/test";
import { productJsonLd, serializeJsonLd } from "../app/_utils/productJsonLd";

const product = {
  id: 7,
  name: "Joystick",
  description: "Para PS5",
  brand: "Sony",
  price: 144000,
  stock: 1,
  images: [{ url: "https://example.com/a.jpg" }],
  properties: { model: "CFI-ZCT1W", color: null },
};
const url = "https://example.com/productos/7";

test("publica precio y stock de un producto disponible", () => {
  expect(productJsonLd(product, url)).toMatchObject({
    "@type": "Product",
    name: "Joystick",
    model: "CFI-ZCT1W",
    offers: {
      price: 144000,
      priceCurrency: "ARS",
      availability: "https://schema.org/InStock",
    },
  });
});

test("marca lo agotado sin publicar su precio", () => {
  const { offers } = productJsonLd({ ...product, stock: 0 }, url);
  expect(offers.availability).toBe("https://schema.org/OutOfStock");
  expect(offers).not.toHaveProperty("price");
});

test("el texto de un producto no puede cerrar el script", () => {
  const html = serializeJsonLd({ name: "</script><script>alert(1)" });
  expect(html).not.toContain("<");
  expect(JSON.parse(html).name).toBe("</script><script>alert(1)");
});
