import { CreditCard, RotateCcw, ShieldCheck, Truck } from "lucide-react";

const ITEMS = [
  {
    icon: ShieldCheck,
    title: "Garantía",
    text: "Por defectos de fábrica",
  },
  {
    icon: Truck,
    title: "Envío a todo el país",
    text: "Por Correo Argentino, con seguimiento",
  },
  {
    icon: CreditCard,
    title: "Pago seguro",
    text: "Con Mercado Pago, hasta en cuotas",
  },
  {
    icon: RotateCcw,
    title: "10 días para arrepentirte",
    text: "Podés devolverlo sin dar motivos",
  },
];

export default function TrustBadges() {
  return (
    <ul className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4 sm:grid-cols-2">
      {ITEMS.map(({ icon: Icon, title, text }) => (
        <li key={title} className="flex items-start gap-3">
          <Icon className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-tight text-gray-900">
              {title}
            </p>
            <p className="text-xs leading-snug text-muted-foreground">{text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
