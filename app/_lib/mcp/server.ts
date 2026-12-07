import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/app/_lib/prisma";
import { getSupplierProduct, searchSupplier } from "@/app/_lib/atacado";
import { deleteImages, uploadImages } from "@/app/_lib/cloudinaryServer";
import { getUsdArsRate, pricingConfig, quotePrice } from "@/app/_lib/pricing";
import { PRODUCT_CATEGORIES } from "@/app/_utils/categories";
import {
  PROPERTIES_COLUMNS,
  flattenProperties,
  formatPropertiesForPrisma,
} from "@/app/_utils/productHelpers";

const CATEGORY_VALUES = [
  "SMARTPHONE",
  "CONSOLE",
  "PERIPHERAL",
  "ACCESSORY",
  "DRONE",
  "OTHER",
] as const;

const INSTRUCTIONS = `Herramientas para administrar los productos de Pixel Point (tienda de electrónica en Argentina) y traer productos del proveedor Atacado Connect (Paraguay).

Para publicar un producto del proveedor:
1. search_supplier_products o get_supplier_product (acepta la URL o el código numérico).
2. Antes de crear, buscá con list_products si ya existe para no duplicarlo; si existe, usá update_product.
3. El proveedor publica en portugués: escribí nombre y descripción en español rioplatense. Mirá con list_products cómo se nombran los productos existentes y seguí ese estilo. No copies frases de garantía ni del proveedor.
4. Traducí las especificaciones y pasalas en "properties" usando las claves estándar cuando correspondan (${PROPERTIES_COLUMNS.join(", ")}). Otras especificaciones útiles van con claves propias en minúscula.
5. Precio: pasá cost_usd con el precio en USD del proveedor; el servidor lo convierte con el dólar USDT de Belo (respaldo ${pricingConfig.fallbackRate}), suma ${pricingConfig.markupPercent}% de margen y redondea hacia arriba a $${pricingConfig.roundTo}. Usá price_ars solo si el usuario da un precio en pesos.
6. Imágenes: pasá las URLs del proveedor en image_urls; el servidor las sube a Cloudinary.
7. El proveedor no informa cantidades. Si el usuario no dijo el stock, preguntale antes de crear.

Mostrale al usuario un resumen (nombre, categoría, marca, costo, cotización y precio final) antes de crear, editar o borrar, salvo que te haya pedido hacerlo directamente.`;

function json(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
  };
}

function fail(message: string) {
  return { content: [{ type: "text" as const, text: message }], isError: true };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function productUrl(id: number) {
  const base = process.env.NEXT_PUBLIC_URL || "https://www.pixel-point.com.ar";
  return `${base.replace(/\/$/, "")}/productos/${id}`;
}

const productInclude = {
  images: { orderBy: { id: "asc" } },
  properties: true,
} as const;

type ProductWithRelations = Prisma.ProductGetPayload<{
  include: typeof productInclude;
}>;

function serializeProduct(p: ProductWithRelations) {
  return {
    id: p.id,
    name: p.name,
    brand: p.brand,
    category: p.category,
    price: p.price,
    stock: p.stock,
    description: p.description,
    images: p.images.map((i) => i.url),
    properties: flattenProperties(p.properties),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    url: productUrl(p.id),
  };
}

const propertiesSchema = z
  .record(z.string(), z.union([z.string(), z.boolean(), z.number()]))
  .describe(
    `Especificaciones en español. Claves estándar: ${PROPERTIES_COLUMNS.join(", ")}. Otras claves se guardan como especificaciones extra.`,
  );

const priceFields = {
  cost_usd: z
    .number()
    .positive()
    .optional()
    .describe(
      "Costo en USD del proveedor. Se convierte a pesos con cotización y margen.",
    ),
  price_ars: z
    .number()
    .positive()
    .optional()
    .describe(
      "Precio final en pesos, si el usuario lo fija a mano. Tiene prioridad sobre cost_usd.",
    ),
  markup_percent: z
    .number()
    .min(0)
    .max(500)
    .optional()
    .describe(
      `Margen para este producto. Por defecto ${pricingConfig.markupPercent}.`,
    ),
};

async function resolvePrice(input: {
  cost_usd?: number;
  price_ars?: number;
  markup_percent?: number;
}) {
  if (input.price_ars !== undefined)
    return { price: input.price_ars, quote: null };
  if (input.cost_usd === undefined) return null;
  const rate = await getUsdArsRate();
  const quote = quotePrice(input.cost_usd, rate, input.markup_percent);
  return { price: quote.priceArs, quote: { ...quote, rateError: rate.error } };
}

function normalizeProperties(input: Record<string, string | boolean | number>) {
  const clean: Record<string, string | boolean> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === "" || value === null || value === undefined) continue;
    const k = key.trim().toLowerCase();
    // fastcharging es la única columna booleana.
    clean[k] =
      k === "fastcharging"
        ? value === true ||
          String(value).toLowerCase() === "true" ||
          ["si", "sí", "yes", "sim", "1"].includes(String(value).toLowerCase())
        : String(value);
  }
  return formatPropertiesForPrisma(clean);
}

export function createMcpServer() {
  const server = new McpServer(
    { name: "pixel-point-productos", version: "1.0.0" },
    { instructions: INSTRUCTIONS },
  );

  server.registerTool(
    "get_exchange_rate",
    {
      title: "Cotización del dólar",
      description:
        "Cotización USD→ARS actual (USDT de Belo), margen y redondeo que se aplican a los precios. Opcionalmente calcula el precio de venta de un costo en USD.",
      inputSchema: {
        cost_usd: z
          .number()
          .positive()
          .optional()
          .describe("Costo en USD para calcular el precio de venta"),
        refresh: z
          .boolean()
          .optional()
          .describe("Ignorar la caché de 5 minutos"),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ cost_usd, refresh }) => {
      const rate = await getUsdArsRate({ forceRefresh: refresh });
      return json({
        ...rate,
        markupPercent: pricingConfig.markupPercent,
        roundTo: pricingConfig.roundTo,
        quote: cost_usd ? quotePrice(cost_usd, rate) : undefined,
      });
    },
  );

  server.registerTool(
    "search_supplier_products",
    {
      title: "Buscar en Atacado Connect",
      description:
        "Busca productos en el catálogo del proveedor Atacado Connect. Devuelve código, nombre (en portugués), costo USD y precio de venta sugerido en pesos.",
      inputSchema: {
        query: z
          .string()
          .min(2)
          .describe("Texto a buscar, ej: 'iphone 16 pro', 'galaxy a57'"),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ query }) => {
      try {
        const [results, rate] = await Promise.all([
          searchSupplier(query),
          getUsdArsRate(),
        ]);
        return json({
          rate: { value: rate.rate, source: rate.source },
          results: results.map((r) => ({
            ...r,
            suggestedPriceArs: r.priceUsd
              ? quotePrice(r.priceUsd, rate).priceArs
              : null,
          })),
        });
      } catch (error) {
        return fail(`No se pudo buscar en Atacado: ${errorMessage(error)}`);
      }
    },
  );

  server.registerTool(
    "get_supplier_product",
    {
      title: "Ficha de producto del proveedor",
      description:
        "Trae la ficha completa de un producto de Atacado Connect: nombre, descripción, marca, costo USD, disponibilidad, imágenes y especificaciones (en portugués), más el precio de venta calculado.",
      inputSchema: {
        url_or_sku: z
          .string()
          .describe("URL de atacadoconnect.com o código numérico del producto"),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ url_or_sku }) => {
      try {
        const [product, rate] = await Promise.all([
          getSupplierProduct(url_or_sku),
          getUsdArsRate(),
        ]);
        return json({
          ...product,
          priceQuote: quotePrice(product.priceUsd, rate),
          rateError: rate.error,
        });
      } catch (error) {
        return fail(`No se pudo leer el producto: ${errorMessage(error)}`);
      }
    },
  );

  server.registerTool(
    "list_products",
    {
      title: "Listar productos de la tienda",
      description:
        "Lista productos de Pixel Point con filtros. Sirve para buscar duplicados y ver el estilo de nombres.",
      inputSchema: {
        query: z
          .string()
          .optional()
          .describe("Texto en nombre, marca o descripción"),
        category: z.enum(CATEGORY_VALUES).optional(),
        brand: z.string().optional(),
        in_stock: z
          .boolean()
          .optional()
          .describe("true: solo con stock; false: solo sin stock"),
        limit: z.number().int().min(1).max(200).default(50),
        offset: z.number().int().min(0).default(0),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ query, category, brand, in_stock, limit, offset }) => {
      const where: Prisma.ProductWhereInput = {
        ...(category && { category }),
        ...(brand && { brand: { equals: brand, mode: "insensitive" } }),
        ...(in_stock === true && { stock: { gt: 0 } }),
        ...(in_stock === false && { stock: { lte: 0 } }),
        ...(query && {
          AND: query
            .split(/\s+/)
            .filter(Boolean)
            .map((word) => ({
              OR: [
                { name: { contains: word, mode: "insensitive" as const } },
                { brand: { contains: word, mode: "insensitive" as const } },
                {
                  description: { contains: word, mode: "insensitive" as const },
                },
              ],
            })),
        }),
      };
      const [total, products] = await Promise.all([
        db.product.count({ where }),
        db.product.findMany({
          where,
          orderBy: { createdAt: "desc" },
          take: limit,
          skip: offset,
          include: { images: { take: 1, orderBy: { id: "asc" } } },
        }),
      ]);
      return json({
        total,
        products: products.map((p) => ({
          id: p.id,
          name: p.name,
          brand: p.brand,
          category: p.category,
          price: p.price,
          stock: p.stock,
          image: p.images[0]?.url ?? null,
          url: productUrl(p.id),
        })),
      });
    },
  );

  server.registerTool(
    "get_product",
    {
      title: "Ver producto de la tienda",
      description:
        "Devuelve un producto de Pixel Point con imágenes y especificaciones.",
      inputSchema: { id: z.number().int().positive() },
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const product = await db.product.findUnique({
        where: { id },
        include: productInclude,
      });
      return product
        ? json(serializeProduct(product))
        : fail(`No existe el producto ${id}`);
    },
  );

  server.registerTool(
    "create_product",
    {
      title: "Publicar producto",
      description:
        "Crea un producto en Pixel Point. Las imágenes externas se suben a Cloudinary. Indicá cost_usd (se convierte con dólar Belo + margen) o price_ars.",
      inputSchema: {
        name: z.string().min(3),
        description: z.string().min(1),
        brand: z
          .string()
          .min(1)
          .describe("Marca con mayúscula inicial, ej: Samsung, Apple, Xiaomi"),
        category: z.enum(CATEGORY_VALUES),
        stock: z.number().int().min(0),
        image_urls: z
          .array(z.string().url())
          .min(1)
          .max(12)
          .describe("En orden: la primera es la portada"),
        properties: propertiesSchema.optional(),
        ...priceFields,
      },
      annotations: {
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async (input) => {
      const price = await resolvePrice(input);
      if (!price) return fail("Falta el precio: pasá cost_usd o price_ars.");

      const { uploaded, failed } = await uploadImages(input.image_urls);
      if (uploaded.length === 0) {
        return fail(
          `No se pudo subir ninguna imagen: ${JSON.stringify(failed)}`,
        );
      }

      try {
        const product = await db.product.create({
          data: {
            name: input.name.trim(),
            description: input.description.trim(),
            brand: input.brand.trim(),
            category: input.category,
            price: price.price,
            stock: input.stock,
            properties: { create: normalizeProperties(input.properties ?? {}) },
            images: { create: uploaded.map((url) => ({ url })) },
          },
          include: productInclude,
        });
        return json({
          created: serializeProduct(product),
          priceQuote: price.quote,
          failedImages: failed,
        });
      } catch (error) {
        // El producto no se creó: no dejar imágenes huérfanas.
        await deleteImages(uploaded);
        return fail(`No se pudo crear el producto: ${errorMessage(error)}`);
      }
    },
  );

  server.registerTool(
    "update_product",
    {
      title: "Editar producto",
      description:
        "Edita un producto existente. Solo cambia los campos que pases. Para el precio usá cost_usd (recalcula con la cotización actual) o price_ars. Las especificaciones se combinan con las existentes salvo replace_properties.",
      inputSchema: {
        id: z.number().int().positive(),
        name: z.string().min(3).optional(),
        description: z.string().min(1).optional(),
        brand: z.string().min(1).optional(),
        category: z.enum(CATEGORY_VALUES).optional(),
        stock: z.number().int().min(0).optional(),
        image_urls: z
          .array(z.string().url())
          .min(1)
          .max(12)
          .optional()
          .describe(
            "Reemplaza todas las imágenes, en este orden. Podés incluir las actuales de Cloudinary para conservarlas.",
          ),
        properties: propertiesSchema
          .optional()
          .describe(
            'Se combinan con las actuales. Un valor vacío "" borra esa clave.',
          ),
        replace_properties: z
          .boolean()
          .optional()
          .describe(
            "Reemplazar todas las especificaciones en lugar de combinarlas",
          ),
        ...priceFields,
      },
      annotations: {
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (input) => {
      const existing = await db.product.findUnique({
        where: { id: input.id },
        include: productInclude,
      });
      if (!existing) return fail(`No existe el producto ${input.id}`);

      const price = await resolvePrice(input);

      let newImageUrls: string[] | undefined;
      let failedImages: { url: string; error: string }[] = [];
      if (input.image_urls) {
        const { uploaded, failed } = await uploadImages(input.image_urls);
        if (uploaded.length === 0)
          return fail(
            `No se pudo subir ninguna imagen: ${JSON.stringify(failed)}`,
          );
        newImageUrls = uploaded;
        failedImages = failed;
      }

      let properties:
        | Prisma.PropertiesUpdateOneWithoutProductNestedInput
        | undefined;
      if (input.properties) {
        const merged: Record<string, string | boolean | number> =
          input.replace_properties
            ? { ...input.properties }
            : {
                ...flattenProperties(existing.properties),
                ...input.properties,
              };
        const data: Record<string, unknown> = normalizeProperties(merged);
        // Todas las columnas se escriben: las que no vienen quedan en null.
        const full = Object.fromEntries(
          PROPERTIES_COLUMNS.map((c) => [c, data[c] ?? null]),
        );
        const row = { ...full, specs: data.specs ?? Prisma.DbNull };
        properties = { upsert: { create: row, update: row } };
      }

      try {
        const product = await db.product.update({
          where: { id: input.id },
          data: {
            ...(input.name !== undefined && { name: input.name.trim() }),
            ...(input.description !== undefined && {
              description: input.description.trim(),
            }),
            ...(input.brand !== undefined && { brand: input.brand.trim() }),
            ...(input.category !== undefined && { category: input.category }),
            ...(input.stock !== undefined && { stock: input.stock }),
            ...(price && { price: price.price }),
            ...(properties && { properties }),
            ...(newImageUrls && {
              images: {
                deleteMany: {},
                create: newImageUrls.map((url) => ({ url })),
              },
            }),
            updatedAt: new Date(),
          },
          include: productInclude,
        });

        if (newImageUrls) {
          const kept = new Set(newImageUrls);
          await deleteImages(
            existing.images.map((i) => i.url).filter((url) => !kept.has(url)),
          );
        }

        return json({
          updated: serializeProduct(product),
          previousPrice: price ? existing.price : undefined,
          priceQuote: price?.quote ?? undefined,
          failedImages: failedImages.length ? failedImages : undefined,
        });
      } catch (error) {
        if (newImageUrls) {
          const old = new Set(existing.images.map((i) => i.url));
          await deleteImages(newImageUrls.filter((url) => !old.has(url)));
        }
        return fail(`No se pudo actualizar: ${errorMessage(error)}`);
      }
    },
  );

  server.registerTool(
    "delete_product",
    {
      title: "Borrar producto",
      description:
        "Borra un producto y sus imágenes de Cloudinary. Si el producto tiene ventas no se puede borrar: en ese caso poné el stock en 0 con update_product.",
      inputSchema: { id: z.number().int().positive() },
      annotations: { destructiveHint: true, idempotentHint: true },
    },
    async ({ id }) => {
      const product = await db.product.findUnique({
        where: { id },
        include: { images: true, _count: { select: { orderItems: true } } },
      });
      if (!product) return fail(`No existe el producto ${id}`);
      if (product._count.orderItems > 0) {
        return fail(
          `El producto ${id} tiene ${product._count.orderItems} venta(s) y no se puede borrar sin perder el historial. Poné el stock en 0 para ocultarlo de la venta.`,
        );
      }
      await db.$transaction([
        db.properties.deleteMany({ where: { productId: id } }),
        db.product.delete({ where: { id } }),
      ]);
      await deleteImages(product.images.map((i) => i.url));
      return json({ deleted: { id, name: product.name } });
    },
  );

  server.registerResource(
    "categories",
    "pixelpoint://categories",
    {
      title: "Categorías y marcas",
      description: "Categorías de la tienda y marcas sugeridas para cada una",
      mimeType: "application/json",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify(PRODUCT_CATEGORIES, null, 2),
        },
      ],
    }),
  );

  return server;
}
