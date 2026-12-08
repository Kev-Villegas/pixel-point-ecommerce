import { db } from "@/app/_lib/prisma";
import { auth } from "@/app/_lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { verifyOrderToken } from "@/app/_lib/orderToken";

export async function GET(request: NextRequest) {
  try {
    const urlParts = request.nextUrl.pathname.split("/");
    const orderId = parseInt(urlParts[urlParts.length - 1], 10);

    if (isNaN(orderId)) {
      return NextResponse.json(
        { error: "ID de orden inválido" },
        { status: 400 },
      );
    }

    const session = await auth();

    if (!session?.user?.email) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const order = await db.order.findUnique({
      where: { id: orderId },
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
    });

    if (!order) {
      return NextResponse.json(
        { error: "Orden no encontrada" },
        { status: 404 },
      );
    }

    if (order.email !== session.user.email) {
      return NextResponse.json(
        { error: "No autorizado para ver este pedido" },
        { status: 403 },
      );
    }

    return NextResponse.json(order);
  } catch (error) {
    console.error("Error obteniendo la orden:", error);
    return NextResponse.json(
      { error: "Error al obtener la orden" },
      { status: 500 },
    );
  }
}

const EDITABLE_STATUSES = ["PAGO_PENDIENTE", "ENVIO_PENDIENTE"];
const VALID_STATUSES = [
  "PAGO_PENDIENTE",
  "ENVIO_PENDIENTE",
  "ENVIADO",
  "ENTREGADO",
] as const;

const ADDRESS_LIMITS: Record<string, number> = {
  username: 120,
  city: 50,
  postalCode: 8,
  streetAddress: 400,
  province: 50,
  phonenumber: 20,
};

export async function PATCH(
  request: NextRequest,
  props: { params: Promise<{ id: string }> },
) {
  const params = await props.params;
  const orderId = parseInt(params.id, 10);

  if (isNaN(orderId)) {
    return NextResponse.json(
      { error: "ID de orden inválido" },
      { status: 400 },
    );
  }

  try {
    const body = await request.json();
    const session = await auth();
    const isAdmin = session?.user?.role === "ADMIN";

    const order = await db.order.findUnique({
      where: { id: orderId },
      select: { email: true, status: true },
    });

    if (!order) {
      return NextResponse.json(
        { error: "Orden no encontrada" },
        { status: 404 },
      );
    }

    // Only the owner (signed token or matching session) or an admin may edit
    const isOwner =
      verifyOrderToken(orderId, body.token) ||
      (!!session?.user?.email && session.user.email === order.email);

    if (!isAdmin && !isOwner) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    const updateData: Record<string, string> = {};

    if (body.status !== undefined) {
      if (!isAdmin) {
        return NextResponse.json(
          { error: "Solo un administrador puede cambiar el estado" },
          { status: 403 },
        );
      }
      if (!VALID_STATUSES.includes(body.status)) {
        return NextResponse.json({ error: "Estado inválido" }, { status: 400 });
      }
      updateData.status = body.status;
    }

    const addressFields = Object.keys(ADDRESS_LIMITS).filter(
      (key) => body[key] !== undefined,
    );

    if (addressFields.length > 0) {
      // Buyers can't change where it ships once it's on its way
      if (!isAdmin && !EDITABLE_STATUSES.includes(order.status)) {
        return NextResponse.json(
          { error: "El pedido ya fue despachado, contactanos para cambiarlo" },
          { status: 409 },
        );
      }

      for (const key of addressFields) {
        const value = body[key];
        if (
          typeof value !== "string" ||
          !value.trim() ||
          value.length > ADDRESS_LIMITS[key]
        ) {
          return NextResponse.json(
            { error: `Campo inválido: ${key}` },
            { status: 400 },
          );
        }
        updateData[key] = value.trim();
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: "No hay cambios para guardar" },
        { status: 400 },
      );
    }

    await db.order.update({
      where: { id: orderId },
      data: updateData,
    });

    return NextResponse.json(
      { message: "Orden actualizada correctamente" },
      { status: 200 },
    );
  } catch (error) {
    console.error("Error al actualizar la orden:", error);
    return NextResponse.json(
      { error: "Error al actualizar la orden" },
      { status: 500 },
    );
  }
}
