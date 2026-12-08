"use client";

import { Loader2 } from "lucide-react";
import PaymentComponent, {
  CheckoutSession,
  PaymentResult,
} from "./PaymentComponent";

interface PaymentModalProps {
  checkout: CheckoutSession;
  processing: boolean;
  /** Changing it remounts the brick, e.g. to retry after a rejection. */
  attempt: number;
  onPaymentStart: () => void;
  onPaymentComplete: (data: PaymentResult) => void;
  onPaymentError: (message: string) => void;
}

export default function PaymentModal({
  checkout,
  processing,
  attempt,
  onPaymentStart,
  onPaymentComplete,
  onPaymentError,
}: PaymentModalProps) {
  return (
    <div className="relative">
      <div className={processing ? "invisible" : undefined}>
        <PaymentComponent
          key={attempt}
          checkout={checkout}
          onPaymentStart={onPaymentStart}
          onPaymentComplete={onPaymentComplete}
          onPaymentError={onPaymentError}
        />
      </div>
      {processing && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
          <Loader2 className="h-12 w-12 animate-spin text-blue-500" />
          <p className="text-center text-gray-600">
            Procesando tu pago, no cierres esta ventana...
          </p>
        </div>
      )}
    </div>
  );
}
