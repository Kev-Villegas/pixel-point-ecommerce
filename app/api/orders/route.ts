import { db } from "@/app/_lib/prisma";
import { auth } from "@/app/_lib/auth";
import { NextRequest, NextResponse } from "next/server";
import MercadoPagoConfig, { Preference } from "mercadopago";
import { parseCartInput, priceCart } from "@/app/_lib/cartPricing";
import { signOrderToken } from "@/app/_lib/orderToken";
import { getClientContext } from "@/app/_lib/getClientContext";
import { sendServerEvent } from "@/app/_lib/fb-conversion-api";
import { userAddressValidation } from "@/app/_schemas/validationSchemas";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user?.email) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const orders = await db.order.findMany({
      where: {
        email: session.user.email,
      },
      include: {
        items: {
          include: {
            product: {
              include: {
                images: true,
                properties: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(orders);
  } catch (error) {
    console.error("Error obteniendo los pedidos:", error);
    return NextResponse.json(
      { error: "Error al obtener los pedidos" },
      { status: 500 },
    );
  }
}

const SITE_URL = "https://www.pixel-point.com.ar";

function formatStreetAddress(a: {
  street_name: string;
  street_number: string;
  floor?: string;
  apartment?: string;
  observations?: string;
}) {
  let line = `${a.street_name.trim()} ${a.street_number.trim()}`;
  if (a.floor?.trim()) line += `, Piso ${a.floor.trim()}`;
  if (a.apartment?.trim()) line += `, Dpto ${a.apartment.trim()}`;
  if (a.observations?.trim()) line += ` (Obs: ${a.observations.trim()})`;
  return line;
}

/**
 * Creates the order with the shipping address BEFORE payment, priced from the
 * database, and the Mercado Pago preference that will charge it.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const lines = parseCartInput(body.cart);
    if (!lines) {
      return NextResponse.json({ error: "Carrito inválido" }, { status: 400 });
    }

    const parsedShipping = userAddressValidation.safeParse(body.shipping);
    if (!parsedShipping.success) {
      return NextResponse.json(
        {
          error: "Datos de envío inválidos",
          fields: parsedShipping.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }
    const shipping = parsedShipping.data;

    const { lines: priced, problems, total } = await priceCart(lines);
    if (problems.length > 0) {
      return NextResponse.json(
        { error: "Hay productos sin stock suficiente", problems },
        { status: 409 },
      );
    }

    const session = await auth();
    // Signed-in buyers keep their account email so the order shows in "Mis pedidos"
    const email = session?.user?.email || shipping.email;

    const order = await db.order.create({
      data: {
        username: `${shipping.name.trim()} ${shipping.surname.trim()}`,
        email,
        city: shipping.city.trim(),
        province: shipping.province.trim(),
        postalCode: shipping.postalCode.trim(),
        streetAddress: formatStreetAddress(shipping),
        phonenumber: shipping.number.trim(),
        totalPrice: total,
        paid: false,
        items: {
          create: priced.map((line) => ({
            product: { connect: { id: line.id } },
            quantity: line.quantity,
          })),
        },
      },
      select: { id: true },
    });

    const { ip, userAgent: serverUserAgent } = getClientContext(request);
    const metaData = body.metaData ?? {};

    // Meta CAPI (fire & forget, never blocks checkout)
    try {
      sendServerEvent(
        "InitiateCheckout",
        {
          value: total,
          currency: "ARS",
          contentIds: priced.map((l) => String(l.id)),
        },
        {
          email,
          phone: shipping.number,
          ip,
          userAgent: metaData.userAgent || serverUserAgent,
        },
        metaData.eventId,
      );
    } catch (error) {
      console.error("⚠️ Error silencioso Meta CAPI:", error);
    }

    const preference = await new Preference(
      new MercadoPagoConfig({
        accessToken: process.env.ACCESS_TOKEN as string,
      }),
    ).create({
      body: {
        items: priced.map((line) => ({
          id: String(line.id),
          title: line.name,
          description: line.description?.slice(0, 250),
          picture_url: line.imageUrl ?? undefined,
          category_id: line.brand,
          quantity: line.quantity,
          unit_price: line.price,
          currency_id: "ARS",
        })),
        payer: {
          name: shipping.name,
          surname: shipping.surname,
          email,
          phone: { area_code: "", number: shipping.number },
          address: {
            zip_code: shipping.postalCode,
            street_name: shipping.street_name,
            street_number: shipping.street_number,
          },
        },
        external_reference: String(order.id),
        notification_url: `${SITE_URL}/api/checkout/notifications`,
        statement_descriptor: "Pixel Point",
        back_urls: {
          success: `${SITE_URL}/checkout/payment/status?orderId=${order.id}`,
          pending: `${SITE_URL}/checkout/payment/status?orderId=${order.id}`,
          failure: `${SITE_URL}/cart`,
        },
        auto_return: "approved",
        metadata: {
          order_id: order.id,
          created_from: session?.user ? "user-checkout" : "guest-checkout",
          ip_address: ip,
          user_agent: serverUserAgent,
        },
      },
    });

    return NextResponse.json(
      {
        orderId: order.id,
        token: signOrderToken(order.id),
        preferenceId: preference.id,
        total,
        lines: priced.map(({ id, price, quantity }) => ({
          id,
          price,
          quantity,
        })),
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Error creando el pedido:", error);
    return NextResponse.json(
      { error: "No pudimos crear el pedido. Probá de nuevo en un momento." },
      { status: 500 },
    );
  }
}
