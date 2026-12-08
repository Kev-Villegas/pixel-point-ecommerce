import { MercadoPagoConfig, Payment } from "mercadopago";
import { NextRequest, NextResponse } from "next/server";
import { getClientContext } from "@/app/_lib/getClientContext";
import { verifyOrderToken } from "@/app/_lib/orderToken";
import { db } from "@/app/_lib/prisma";

const SITE_URL = "https://www.pixel-point.com.ar";

/**
 * Charges an existing order. The amount and items always come from the
 * order stored in the database, never from the browser.
 */
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { formData, orderId: rawOrderId, token } = body ?? {};
  const orderId = Number(rawOrderId);

  if (!Number.isInteger(orderId) || !verifyOrderToken(orderId, token)) {
    return NextResponse.json({ error: "Orden inválida" }, { status: 403 });
  }

  if (!formData || typeof formData !== "object") {
    return NextResponse.json(
      { error: "Datos de pago inválidos" },
      { status: 400 },
    );
  }

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        include: {
          product: {
            include: { images: { take: 1, orderBy: { id: "asc" } } },
          },
        },
      },
    },
  });

  if (!order) {
    return NextResponse.json({ error: "Orden no encontrada" }, { status: 404 });
  }
  if (order.paid) {
    return NextResponse.json(
      { error: "Esta orden ya fue pagada" },
      { status: 409 },
    );
  }

  const deviceId = request.headers.get("x-meli-session-id") || undefined;
  const { ip, userAgent } = getClientContext(request);
  const [firstName, ...rest] = order.username.split(" ");

  const payment = new Payment(
    new MercadoPagoConfig({ accessToken: process.env.ACCESS_TOKEN as string }),
  );

  try {
    const response = await payment.create({
      body: {
        ...formData,
        // Server-controlled fields: these override anything the client sent
        transaction_amount: order.totalPrice,
        external_reference: String(order.id),
        notification_url: `${SITE_URL}/api/checkout/notifications`,
        statement_descriptor: "Pixel Point",
        description: `Pedido #${order.id} - Pixel Point`,
        three_d_secure_mode: "optional",
        metadata: {
          order_id: order.id,
          device_id: deviceId,
          ip_address: ip,
          user_agent: userAgent,
          created_at: new Date().toISOString(),
        },
        additional_info: {
          items: order.items.map((item) => ({
            id: String(item.productId),
            title: item.product.name,
            description: item.product.description?.slice(0, 250),
            picture_url: item.product.images[0]?.url,
            category_id: item.product.brand,
            quantity: item.quantity,
            unit_price: item.product.price,
          })),
          payer: {
            first_name: firstName,
            last_name: rest.join(" "),
            phone: { area_code: "", number: order.phonenumber },
            address: {
              zip_code: order.postalCode,
              street_name: order.streetAddress,
            },
          },
        },
      },
    });

    return NextResponse.json(
      { id: response.id, status: response.status },
      { status: 201 },
    );
  } catch (error) {
    console.error("Error al procesar el pago:", error);
    return NextResponse.json(
      { error: "Error al procesar el pago" },
      { status: 500 },
    );
  }
}
