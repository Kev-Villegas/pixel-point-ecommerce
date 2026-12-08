import useDeviceStore from "@/store/useDeviceIdStore";
import { Brand, initMercadoPago, Payment } from "@mercadopago/sdk-react";
import { IPaymentBrickCustomization } from "@mercadopago/sdk-react/esm/bricks/payment/type";
import axios from "axios";
import { useEffect } from "react";
import { Card } from "./ui/card";

export interface CheckoutSession {
  orderId: number;
  token: string;
  preferenceId: string;
  total: number;
}

export interface PaymentResult {
  id: string;
  status: string;
  orderId: number;
}

interface PaymentComponentProps {
  checkout: CheckoutSession;
  onPaymentStart?: () => void;
  onPaymentComplete: (data: PaymentResult) => void;
  onPaymentError: (message: string) => void;
}

const customization: IPaymentBrickCustomization = {
  visual: {
    hideFormTitle: true,
    style: { theme: "default" },
  },
  paymentMethods: {
    ticket: "all",
    creditCard: "all",
    debitCard: "all",
    prepaidCard: "all",
    mercadoPago: "all",
  } as any,
};

export default function PaymentComponent({
  checkout,
  onPaymentStart,
  onPaymentComplete,
  onPaymentError,
}: PaymentComponentProps) {
  const deviceId = useDeviceStore((state) => state.deviceId);

  useEffect(() => {
    initMercadoPago(process.env.NEXT_PUBLIC_PUBLIC_KEY as string);
  }, []);

  const onSubmit = async ({ selectedPaymentMethod, formData }: any) => {
    // Paying with the Mercado Pago account redirects to the preference,
    // which already carries the order id, amount and return URLs.
    if (
      selectedPaymentMethod === "wallet_purchase" ||
      selectedPaymentMethod === "onboarding_credits"
    ) {
      return;
    }

    onPaymentStart?.();
    try {
      const { data } = await axios.post(
        "/api/checkout",
        {
          formData,
          orderId: checkout.orderId,
          token: checkout.token,
        },
        { headers: { "X-meli-session-id": deviceId } },
      );
      onPaymentComplete({
        id: String(data.id),
        status: data.status,
        orderId: checkout.orderId,
      });
    } catch (err) {
      console.error(err);
      onPaymentError(
        (axios.isAxiosError(err) && err.response?.data?.error) ||
          "No pudimos procesar el pago. Probá de nuevo o con otro medio.",
      );
    }
  };

  useEffect(() => {
    if (!deviceId) return;
    fetch("/api/checkout/preferences/context", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferenceId: checkout.preferenceId, deviceId }),
    }).catch((e) => console.warn("Failed to send device id", e));
  }, [deviceId, checkout.preferenceId]);

  return (
    <Card className="min-h-[515px] border-none shadow-none">
      <Brand />
      <Payment
        initialization={{
          amount: checkout.total,
          preferenceId: checkout.preferenceId,
        }}
        customization={customization}
        onSubmit={onSubmit}
        onError={(error) => console.log(error)}
      />
    </Card>
  );
}
