"use client";

import { useEffect } from "react";
import { LockKeyhole } from "lucide-react";
import { useSession } from "next-auth/react";
import { useAuthModal } from "@/app/_hooks/useAuthModal";

interface LoginRequiredProps {
  title: string;
  description: string;
  children: React.ReactNode;
}

/**
 * Renders children only for signed-in users. Guests get a friendly prompt
 * and the login modal opens automatically.
 */
export default function LoginRequired({
  title,
  description,
  children,
}: LoginRequiredProps) {
  const { status } = useSession();
  const { openModal } = useAuthModal();

  useEffect(() => {
    if (status === "unauthenticated") openModal("signin");
  }, [status, openModal]);

  if (status === "loading") {
    return <div className="min-h-[60vh]" aria-busy="true" />;
  }

  if (status === "unauthenticated") {
    return (
      <section className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-8 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white shadow-sm">
          <LockKeyhole className="h-8 w-8 text-muted-foreground" />
        </div>
        <h1 className="mb-1 text-xl font-bold text-gray-900">{title}</h1>
        <p className="max-w-xs text-sm text-muted-foreground">{description}</p>
        <div className="mt-6 flex w-full max-w-xs flex-col gap-2">
          <button
            type="button"
            onClick={() => openModal("signin")}
            className="h-11 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground"
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            onClick={() => openModal("signup")}
            className="h-11 rounded-full border border-gray-300 bg-white px-6 text-sm font-medium text-gray-700"
          >
            Crear cuenta
          </button>
        </div>
      </section>
    );
  }

  return <>{children}</>;
}
