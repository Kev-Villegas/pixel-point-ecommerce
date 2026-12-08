"use client";

import { Button } from "@/app/_components/ui/button";
import { Input } from "@/app/_components/ui/input";
import { Label } from "@/app/_components/ui/label";
import { userAddressValidation } from "@/app/_schemas/validationSchemas";
import { useUserInfoStore } from "@/store/useUserInfoStore";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import type * as z from "zod";
import { Textarea } from "./ui/textarea";

export type ShippingValues = z.infer<typeof userAddressValidation>;

interface ShippingAddressFormProps {
  /** Receives validated values. Throw an Error to show its message. */
  onSubmit: (values: ShippingValues) => Promise<void>;
  submitLabel?: string;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-sm text-red-600" role="alert">
      {message}
    </p>
  );
}

export function ShippingAddressForm({
  onSubmit,
  submitLabel = "Continuar al pago",
}: ShippingAddressFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const session = useSession();
  const isLoggedIn = session.status === "authenticated";
  const {
    phoneNumber,
    streetName,
    streetNumber,
    province,
    city,
    postalCode,
    apartment,
    floor,
    observations,
    updateUser,
  } = useUserInfoStore();

  const fullName = session?.data?.user?.name?.trim() ?? "";
  const [firstName, ...lastNames] = fullName.split(/\s+/);

  const defaults = {
    name: firstName ?? "",
    surname: lastNames.join(" "),
    street_name: streetName,
    street_number: streetNumber,
    email: session?.data?.user?.email ?? "",
    number: phoneNumber,
    city,
    province,
    postalCode,
    floor,
    apartment,
    observations,
  };

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<ShippingValues>({
    resolver: zodResolver(userAddressValidation),
    defaultValues: defaults,
  });

  // Prefill once the session / saved profile loads
  useEffect(() => {
    reset(defaults);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.status, streetName, phoneNumber, city, postalCode, reset]);

  const submit = async (values: ShippingValues) => {
    setIsSubmitting(true);
    setFormError(null);

    try {
      await onSubmit(values);

      // Remember the address for next time (best effort, never blocks checkout)
      const profile = {
        phoneNumber: values.number,
        streetName: values.street_name,
        streetNumber: values.street_number,
        province: values.province,
        city: values.city,
        postalCode: values.postalCode,
        apartment: values.apartment ?? "",
        floor: values.floor ?? "",
        observations: values.observations ?? "",
      };
      updateUser(profile);
      if (isLoggedIn) {
        axios.put("/api/users", profile).catch(() => {});
      }
    } catch (err) {
      const message =
        (axios.isAxiosError(err) && err.response?.data?.error) ||
        (err instanceof Error && err.message) ||
        "No pudimos guardar tus datos. Revisá tu conexión y probá de nuevo.";
      setFormError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name">Nombre</Label>
          <Input
            id="name"
            autoComplete="given-name"
            placeholder="Juan"
            {...register("name")}
          />
          <FieldError message={errors.name?.message} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="surname">Apellido</Label>
          <Input
            id="surname"
            autoComplete="family-name"
            placeholder="Pérez"
            {...register("surname")}
          />
          <FieldError message={errors.surname?.message} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="email">Correo electrónico</Label>
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="juan@gmail.com"
            readOnly={isLoggedIn}
            className={isLoggedIn ? "bg-gray-100 text-gray-600" : undefined}
            {...register("email")}
          />
          <FieldError message={errors.email?.message} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="number">Celular (sin 0 ni 15)</Label>
          <Input
            id="number"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="3764123456"
            {...register("number")}
          />
          <FieldError message={errors.number?.message} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="province">Provincia</Label>
          <Input
            id="province"
            autoComplete="address-level1"
            placeholder="Misiones"
            {...register("province")}
          />
          <FieldError message={errors.province?.message} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="city">Localidad</Label>
          <Input
            id="city"
            autoComplete="address-level2"
            placeholder="Posadas"
            {...register("city")}
          />
          <FieldError message={errors.city?.message} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="street_name">Dirección</Label>
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-2">
            <Input
              id="street_name"
              autoComplete="address-line1"
              placeholder="Calle"
              {...register("street_name")}
            />
          </div>
          <div className="col-span-1">
            <Input
              id="street_number"
              inputMode="numeric"
              placeholder="Altura"
              aria-label="Altura"
              {...register("street_number")}
            />
          </div>
          <div className="col-span-1">
            <Input
              id="floor"
              placeholder="Piso"
              aria-label="Piso"
              {...register("floor")}
            />
          </div>
          <div className="col-span-1">
            <Input
              id="apartment"
              placeholder="Dpto"
              aria-label="Departamento"
              {...register("apartment")}
            />
          </div>
          <div className="col-span-1">
            <Input
              id="postalCode"
              inputMode="numeric"
              autoComplete="postal-code"
              placeholder="CP"
              aria-label="Código postal"
              {...register("postalCode")}
            />
          </div>
        </div>
        <FieldError message={errors.street_name?.message} />
        <FieldError message={errors.street_number?.message} />
        <FieldError message={errors.postalCode?.message} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="observations">Observaciones (opcional)</Label>
        <Textarea
          id="observations"
          placeholder="Ej: Tocar timbre, dejar en portería..."
          {...register("observations")}
        />
        <FieldError message={errors.observations?.message} />
      </div>

      <p className="text-xs text-muted-foreground">
        Usamos estos datos para despachar tu pedido por Correo Argentino.
        Revisalos bien antes de continuar.
      </p>

      {formError && (
        <div
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          role="alert"
        >
          {formError}
        </div>
      )}

      <Button
        type="submit"
        disabled={isSubmitting}
        className="h-12 w-full rounded-xl text-base"
      >
        {isSubmitting ? "Guardando..." : submitLabel}
      </Button>
    </form>
  );
}
