"use client";

import { useCartStore } from "@/store/useCartStore";
import { m, AnimatePresence, LazyMotion, domAnimation } from "framer-motion";
import { X } from "lucide-react";
import { toast } from "react-hot-toast";
import { Button } from "../_components/ui/button";
import { Card } from "../_components/ui/card";
import { Separator } from "../_components/ui/separator";
import { CartOrderSummary } from "./_components/CartOrderSummary";
import { CartProductItem } from "./_components/CartProductItem";
import { EmptyCartBanner } from "./_components/EmptyCartBanner";
import PaymentModal from "@/app/_components/PaymentModal";
import type {
  CheckoutSession,
  PaymentResult,
} from "@/app/_components/PaymentComponent";
import {
  ShippingAddressForm,
  ShippingValues,
} from "@/app/_components/ShippingAddressForm";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/app/_components/ui/dialog";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, Suspense } from "react";
import axios from "axios";
import { fbq } from "@/app/_utils/pixel";

type CheckoutStep = "address" | "payment";

type CartProblem = {
  name: string | null;
  reason: string;
  stock: number;
};

function describeProblems(problems: CartProblem[]) {
  return problems
    .map((p) =>
      p.reason === "insufficient_stock"
        ? `${p.name}: quedan ${p.stock}`
        : `${p.name ?? "Un producto"}: sin stock`,
    )
    .join(" · ");
}

function CartPageContent() {
  const {
    cartProducts,
    removeProduct,
    clearCart,
    updateProductQuantity,
    syncCart,
  } = useCartStore();
  const router = useRouter();

  const [step, setStep] = useState<CheckoutStep | null>(null);
  const [checkout, setCheckout] = useState<CheckoutSession | null>(null);
  const [processing, setProcessing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(true);
  const syncedRef = useRef(false);

  // Refresh prices and stock: a cart saved days ago may be out of date
  const refreshCart = async (showToast: boolean) => {
    const ids = useCartStore.getState().cartProducts.map((p) => p.id);
    if (ids.length === 0) return;
    const { data } = await axios.post("/api/cart/validate", { ids });
    const result = syncCart(data.products);
    if (!showToast) return;
    if (result.removed.length) {
      toast.error(`Sin stock, lo quitamos: ${result.removed.join(", ")}`, {
        duration: 5000,
      });
    }
    if (result.reduced.length) {
      toast(`Ajustamos la cantidad por stock: ${result.reduced.join(", ")}`, {
        duration: 5000,
      });
    }
    if (result.priceChanged) {
      toast("Actualizamos los precios de tu carrito", { duration: 4000 });
    }
  };

  useEffect(() => {
    if (syncedRef.current) return;
    syncedRef.current = true;
    refreshCart(true)
      .catch((e) => console.warn("No se pudo validar el carrito", e))
      .finally(() => setSyncing(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRemoveProduct = (productId: number) => {
    removeProduct(productId);
    toast.success("Producto eliminado del carrito");
  };

  const handleClearCart = () => {
    clearCart();
    toast.success("Carrito vacío");
  };

  const handleQuantityChange = (productId: number, increment: boolean) => {
    updateProductQuantity(productId, increment);
    const updatedProduct = cartProducts.find(
      (product) => product.id === productId,
    );
    if (updatedProduct && updatedProduct.quantity === 0) {
      toast.success("Producto eliminado del carrito");
    }
  };

  const getTotalOrderPrice = () => {
    return cartProducts.reduce(
      (total, product) => total + product.price * product.quantity,
      0,
    );
  };

  const openCheckout = () => {
    setPaymentError(null);
    setStep(checkout ? "payment" : "address");
  };

  const handleCloseModal = () => {
    if (processing) return;
    setStep(null);
  };

  // Step 1: create the order (with address) on the server, priced from the DB
  const handleAddressSubmit = async (values: ShippingValues) => {
    const eventId = `checkout_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const total = getTotalOrderPrice();

    try {
      const { data } = await axios.post("/api/orders", {
        cart: cartProducts.map((p) => ({ id: p.id, quantity: p.quantity })),
        shipping: values,
        metaData: { eventId, userAgent: navigator.userAgent },
      });

      fbq(
        "track",
        "InitiateCheckout",
        {
          value: data.total,
          currency: "ARS",
          contents: cartProducts.map((item) => ({
            id: item.id,
            quantity: item.quantity,
          })),
          content_ids: cartProducts.map((item) => item.id),
          content_type: "product",
        },
        { eventID: eventId },
      );

      if (Math.abs(data.total - total) > 1) {
        toast("El total se actualizó con los precios vigentes", {
          duration: 4000,
        });
        refreshCart(false).catch(() => {});
      }

      setCheckout({
        orderId: data.orderId,
        token: data.token,
        preferenceId: data.preferenceId,
        total: data.total,
      });
      setStep("payment");
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        await refreshCart(false).catch(() => {});
        setStep(null);
        toast.error(
          `Algunos productos cambiaron de stock. ${describeProblems(
            err.response.data?.problems ?? [],
          )}`,
          { duration: 6000 },
        );
        return;
      }
      throw err;
    }
  };

  // Step 2: payment result
  const handlePaymentComplete = ({ id, status, orderId }: PaymentResult) => {
    setProcessing(false);

    if (status === "rejected") {
      setPaymentError(
        "El pago fue rechazado. Probá con otra tarjeta u otro medio de pago.",
      );
      setAttempt((a) => a + 1);
      return;
    }

    const ok = status === "approved" ? "&ok" : "";
    router.replace(`/checkout/payment/status?id=${id}&orderId=${orderId}${ok}`);
  };

  const handlePaymentError = (message: string) => {
    setProcessing(false);
    setPaymentError(message);
    setAttempt((a) => a + 1);
  };

  // Any cart change invalidates the order created for the old cart
  const cartKey = cartProducts.map((p) => `${p.id}x${p.quantity}`).join(",");
  const lastCartKey = useRef(cartKey);
  useEffect(() => {
    if (lastCartKey.current !== cartKey) {
      lastCartKey.current = cartKey;
      setCheckout(null);
    }
  }, [cartKey]);

  return (
    <LazyMotion features={domAnimation}>
      <m.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.4 }}
        className="min-h-screen bg-gray-50"
      >
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <h1 className="mb-8 text-3xl font-bold text-gray-900">
            Carrito de Compras
          </h1>

          {cartProducts.length === 0 ? (
            <EmptyCartBanner />
          ) : (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[2fr,1fr]">
              {/* Left Column: Product List */}
              <m.div
                className="space-y-6"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4 }}
              >
                <Card className="overflow-hidden shadow-sm">
                  {/* Table Header - Hidden on mobile */}
                  <div className="hidden grid-cols-[2fr,1fr,1fr,auto] gap-4 border-b border-gray-200 bg-white px-6 py-4 text-sm font-semibold text-gray-500 md:grid">
                    <div>Producto</div>
                    <div className="text-center">Cantidad</div>
                    <div className="text-center">Total</div>
                    <div className="text-right">Acción</div>
                  </div>

                  {/* Product List */}
                  <div className="px-4 md:px-6">
                    <AnimatePresence>
                      {cartProducts.map((product) => (
                        <CartProductItem
                          key={product.id}
                          product={product}
                          onQuantityChange={handleQuantityChange}
                          onRemove={handleRemoveProduct}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                </Card>

                <div className="flex justify-end">
                  <Button
                    variant="ghost"
                    className="text-red-500 hover:bg-red-50 hover:text-red-600"
                    onClick={handleClearCart}
                  >
                    <X className="mr-2 h-4 w-4" />
                    Vaciar Carrito
                  </Button>
                </div>
              </m.div>

              {/* Right Column: Order Summary */}
              <div>
                <CartOrderSummary
                  cartProducts={cartProducts}
                  getTotalOrderPrice={getTotalOrderPrice}
                  onCheckout={openCheckout}
                  disabled={syncing}
                />
              </div>
            </div>
          )}
        </div>

        {/* Checkout: shipping address first, then payment */}
        {step && (
          <Dialog
            open
            onOpenChange={(open) => {
              if (!open) handleCloseModal();
            }}
          >
            <DialogContent
              hideCloseButton={processing}
              onInteractOutside={(e) => e.preventDefault()}
              className="max-h-[92dvh] w-[calc(100%-1rem)] overflow-y-auto rounded-2xl bg-white p-4 sm:max-w-[600px] sm:p-6"
            >
              <DialogTitle className="sr-only">
                {step === "address" ? "Datos de envío" : "Pago"}
              </DialogTitle>
              <DialogDescription className="sr-only">
                Finalizá tu compra en dos pasos
              </DialogDescription>
              {step === "address" && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">
                      ¿A dónde te lo enviamos?
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      Paso 1 de 2 · Después elegís cómo pagar.
                    </p>
                  </div>
                  <ShippingAddressForm onSubmit={handleAddressSubmit} />
                </div>
              )}

              {step === "payment" && checkout && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-xl font-bold text-gray-900">
                        Pagá tu pedido #{checkout.orderId}
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        Paso 2 de 2 · Total $
                        {checkout.total.toLocaleString("es-AR")}
                      </p>
                    </div>
                    {!processing && (
                      <button
                        type="button"
                        onClick={() => setStep("address")}
                        className="shrink-0 text-sm font-medium text-blue-700 underline"
                      >
                        Editar envío
                      </button>
                    )}
                  </div>
                  {paymentError && (
                    <div
                      className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                      role="alert"
                    >
                      {paymentError}
                    </div>
                  )}
                  <PaymentModal
                    checkout={checkout}
                    processing={processing}
                    attempt={attempt}
                    onPaymentStart={() => {
                      setPaymentError(null);
                      setProcessing(true);
                    }}
                    onPaymentComplete={handlePaymentComplete}
                    onPaymentError={handlePaymentError}
                  />
                </div>
              )}
            </DialogContent>
          </Dialog>
        )}
      </m.div>
    </LazyMotion>
  );
}

export default function CartPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50">
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <h1 className="mb-8 text-3xl font-bold text-gray-900">
              Carrito de Compras
            </h1>
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-gray-900 border-r-transparent"></div>
                <p className="text-gray-600">Cargando carrito...</p>
              </div>
            </div>
          </div>
        </div>
      }
    >
      <CartPageContent />
    </Suspense>
  );
}
