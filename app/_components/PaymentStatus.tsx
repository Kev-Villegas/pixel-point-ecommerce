"use client";

import { initMercadoPago, StatusScreen } from "@mercadopago/sdk-react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Clock } from "lucide-react";
import { fbq } from "@/app/_utils/pixel";
import { useCartStore } from "@/store/useCartStore";
import { useEffect, useRef } from "react";

initMercadoPago(process.env.NEXT_PUBLIC_PUBLIC_KEY as string);

export default function PaymentStatus() {
  const searchParams = useSearchParams();
  const { cartProducts, clearCart } = useCartStore();
  const hasFiredRef = useRef(false);

  // Our own redirect uses ?id=&ok; Mercado Pago's return URL uses
  // ?payment_id=&status=approved
  const paymentId =
    searchParams.get("id") || searchParams.get("payment_id") || "";
  const mpStatus =
    searchParams.get("status") || searchParams.get("collection_status");
  const isApproved = searchParams.has("ok") || mpStatus === "approved";
  const isPending =
    !isApproved && (mpStatus === "pending" || mpStatus === "in_process");
  const orderId =
    searchParams.get("orderId") || searchParams.get("external_reference");

  useEffect(() => {
    if (hasFiredRef.current || !orderId) return;
    if (!isApproved && !isPending) return;
    hasFiredRef.current = true;

    if (isApproved) {
      fbq(
        "track",
        "Purchase",
        {
          value: cartProducts.reduce((t, p) => t + p.price * p.quantity, 0),
          currency: "ARS",
          contents: cartProducts.map((p) => ({
            id: p.id,
            quantity: p.quantity,
            item_price: p.price,
          })),
          content_ids: cartProducts.map((p) => p.id),
          content_type: "product",
        },
        { eventID: orderId.toString() },
      );
    }

    // The order already exists with its address: the cart is done either way
    clearCart();
  }, [isApproved, isPending, cartProducts, clearCart, orderId]);

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-lg flex-col gap-4 px-4 py-6">
      {orderId && (isApproved || isPending) && (
        <div
          className={`flex gap-3 rounded-2xl border p-4 ${
            isApproved
              ? "border-emerald-200 bg-emerald-50"
              : "border-amber-200 bg-amber-50"
          }`}
        >
          {isApproved ? (
            <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
          ) : (
            <Clock className="h-6 w-6 shrink-0 text-amber-600" />
          )}
          <div className="text-sm">
            <p className="font-semibold text-gray-900">
              {isApproved
                ? `¡Listo! Tu pedido #${orderId} está confirmado`
                : `Tu pedido #${orderId} está reservado`}
            </p>
            <p className="mt-1 text-gray-700">
              {isApproved
                ? "Ya tenemos tu dirección de envío. Te vamos a mandar el código de seguimiento de Correo Argentino cuando lo despachemos."
                : "Apenas se acredite el pago, lo despachamos a la dirección que cargaste."}
            </p>
          </div>
        </div>
      )}

      {paymentId && (
        <div className="overflow-hidden rounded-2xl bg-white">
          <StatusScreen
            initialization={{ paymentId }}
            customization={{
              backUrls: {
                error: `${process.env.NEXT_PUBLIC_URL}/cart`,
                return: process.env.NEXT_PUBLIC_URL,
              },
              visual: { showExternalReference: true },
            }}
            onError={(err) => console.log(err)}
          />
        </div>
      )}

      <Link
        href="/"
        className="flex h-11 items-center justify-center rounded-full border border-gray-300 bg-white text-sm font-medium text-gray-700"
      >
        Volver a la tienda
      </Link>
    </div>
  );
}
