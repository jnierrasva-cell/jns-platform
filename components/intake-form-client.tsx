"use client";

import { useMemo, useState, useTransition } from "react";
import { CountryPhoneInput } from "@/components/country-phone-input";
import { submitIntakeForm } from "@/app/forms/[orgSlug]/[formSlug]/actions";
import {
  type FormAppearance,
  type FormField,
  DEFAULT_APPEARANCE,
  cardSurfaceFor,
  getContrastTextColor,
  mutedTextFor,
  normalizeHex,
  visibleFields,
} from "@/lib/forms/fields";

export function IntakeFormClient({
  orgSlug,
  formSlug,
  businessName,
  logoUrl,
  formName,
  headline,
  description,
  successMessage,
  fields,
  appearance,
}: {
  orgSlug: string;
  formSlug: string;
  businessName: string;
  logoUrl?: string | null;
  formName: string;
  headline?: string | null;
  description?: string | null;
  successMessage: string | null;
  fields: FormField[];
  appearance?: FormAppearance | null;
}) {
  const look = appearance || DEFAULT_APPEARANCE;
  const accent = normalizeHex(look.accent, DEFAULT_APPEARANCE.accent);
  const background = normalizeHex(look.background, DEFAULT_APPEARANCE.background);
  const card = cardSurfaceFor(background);
  const text = getContrastTextColor(card);
  const muted = mutedTextFor(card);
  const buttonText = getContrastTextColor(accent);
  const pageText = getContrastTextColor(background);
  const border = text === "#ffffff" ? "rgba(255,255,255,0.16)" : "rgba(15,23,42,0.12)";

  const enabledFields = useMemo(() => visibleFields(fields || []), [fields]);

  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [isPending, startTransition] = useTransition();

  function setField(id: string, value: string) {
    setValues((prev) => ({ ...prev, [id]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    for (const field of enabledFields) {
      const v = (values[field.id] || "").trim();
      if (field.required && !v) {
        setError(`${field.label} is required`);
        return;
      }
      if (field.type === "email" && v && !v.includes("@")) {
        setError("Enter a valid email");
        return;
      }
    }

    startTransition(async () => {
      try {
        await submitIntakeForm({
          orgSlug,
          formSlug,
          responses: values,
        });
        setDone(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not submit");
      }
    });
  }

  const shell = (children: React.ReactNode) => (
    <div className="min-h-screen" style={{ backgroundColor: background, color: pageText }}>
      <div className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-10 sm:px-6">
        {children}
        <p className="mt-8 text-center text-[11px]" style={{ color: muted }}>
          Powered by{" "}
          <a
            href="https://jnsystem.app"
            className="font-medium underline-offset-2 hover:underline"
            style={{ color: pageText }}
            target="_blank"
            rel="noreferrer"
          >
            JNS
          </a>
        </p>
      </div>
    </div>
  );

  const brandHeader = (
    <div className="flex flex-col items-center text-center">
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt={businessName}
          className="mb-4 max-h-14 w-auto max-w-[200px] object-contain"
        />
      ) : (
        <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: muted }}>
          {businessName}
        </p>
      )}
      {logoUrl ? (
        <p className="text-sm font-medium" style={{ color: muted }}>{businessName}</p>
      ) : null}
    </div>
  );

  if (done) {
    return shell(
      <div
        className="rounded-2xl border p-8 text-center shadow-sm"
        style={{ backgroundColor: card, borderColor: border, color: text }}
      >
        {brandHeader}
        <h1 className="mt-4 text-2xl font-semibold tracking-tight" style={{ color: text }}>
          Thank you
        </h1>
        <p className="mt-3 text-sm leading-relaxed" style={{ color: muted }}>
          {successMessage || "We received your submission and will be in touch."}
        </p>
      </div>,
    );
  }

  return shell(
    <div
      className="rounded-2xl border p-6 shadow-sm sm:p-8"
      style={{ backgroundColor: card, borderColor: border, color: text }}
    >
      {brandHeader}
      <h1 className="mt-4 text-center text-2xl font-semibold tracking-tight" style={{ color: text }}>
        {headline?.trim() || formName}
      </h1>
      <p className="mt-2 text-center text-sm leading-relaxed" style={{ color: muted }}>
        {description?.trim() || `Send a message to ${businessName}. We’ll follow up soon.`}
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-4">
        {enabledFields.map((field) => (
          <div key={field.id} className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" style={{ color: text }}>
              {field.label}
              {field.required ? <span style={{ color: muted }}> *</span> : null}
            </label>
            {field.type === "textarea" ? (
              <textarea
                value={values[field.id] || ""}
                onChange={(e) => setField(field.id, e.target.value)}
                rows={4}
                required={field.required}
                maxLength={2000}
                className="rounded-xl border px-3.5 py-3 text-sm outline-none transition"
                style={{
                  backgroundColor: text === "#ffffff" ? "rgba(15,23,42,0.35)" : "#ffffff",
                  borderColor: border,
                  color: text,
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = accent;
                  e.currentTarget.style.boxShadow = `0 0 0 3px ${accent}33`;
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = border;
                  e.currentTarget.style.boxShadow = "none";
                }}
              />
            ) : field.type === "phone" ? (
              <div className="rounded-xl border px-1 py-1" style={{ borderColor: border, backgroundColor: "#ffffff" }}>
                <CountryPhoneInput
                  value={values[field.id] || ""}
                  onChange={(v) => setField(field.id, v)}
                />
              </div>
            ) : (
              <input
                type={field.type === "email" ? "email" : "text"}
                value={values[field.id] || ""}
                onChange={(e) => setField(field.id, e.target.value)}
                required={field.required}
                maxLength={field.type === "email" ? 254 : 500}
                className="rounded-xl border px-3.5 py-3 text-sm outline-none transition"
                style={{
                  backgroundColor: text === "#ffffff" ? "rgba(15,23,42,0.35)" : "#ffffff",
                  borderColor: border,
                  color: text,
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = accent;
                  e.currentTarget.style.boxShadow = `0 0 0 3px ${accent}33`;
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = border;
                  e.currentTarget.style.boxShadow = "none";
                }}
              />
            )}
          </div>
        ))}

        {error ? (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isPending}
          className="w-full rounded-xl px-4 py-3 text-sm font-semibold transition disabled:opacity-60 min-h-[44px]"
          style={{ backgroundColor: accent, color: buttonText }}
        >
          {isPending ? "Sending…" : "Submit"}
        </button>
      </form>
    </div>,
  );
}
