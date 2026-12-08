import { redirect } from "next/navigation";

// The payment step now lives inside the cart checkout flow.
export default function PaymentPage() {
  redirect("/cart");
}
