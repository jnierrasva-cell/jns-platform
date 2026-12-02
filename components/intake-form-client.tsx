"use client";

import { useMemo, useState, useTransition } from "react";
import { CountryPhoneInput } from "@/components/country-phone-input";
import { submitIntakeForm } from "@/app/forms/[orgSlug]/[formSlug]/actions";
import {
  type FormAccent,
  type FormAppearance,
  type FormField,
  type FormPreset,
  DEFAULT_APPEARANCE,
  visibleFields,
} from "@/lib/forms/fields";

const ACCENT: Record<FormAccent, { button: string; ring: string; focus: string }> = {
  sky: {
    button: "bg-sky-600 hover:bg-sky-700",
    ring: "focus:border-sky-300 focus:ring-sky-100",
    focus: "focus:border-sky-300 focus:ring-2 focus:ring-sky-100",
  },
  emerald: {
    button: "bg-emerald-600 hover:bg-emerald-700",
    ring: "focus:border-emerald-300 focus:ring-emerald-100",
    focus: "focus:border-emerald-300 focus:ring-2 focus:ring-emerald-100",
  },
  violet: {
    button: "bg-violet-600 hover:bg-violet-700",
    ring: "focus:border-violet-300 focus:ring-violet-100",
    focus: "focus:border-violet-300 focus:ring-2 focus:ring-violet-100",
  },
  rose: {
    button: "bg-rose-600 hover:bg-rose-700",
    ring: "focus:border-rose-300 focus:ring-rose-100",
    focus: "focus:border-rose-300 focus:ring-2 focus:ring-rose-100",
  },
  slate: {
    button: "bg-slate-800 hover:bg-slate-900",
    ring: "focus:border-slate-300 focus:ring-slate-100",
    focus: "focus:border-slate-300 focus:ring-2 focus:ring-slate-100",
  },
  amber: {
    button: "bg-amber-600 hover:bg-amber-700",
    ring: "focus:border-amber-300 focus:ring-amber-100",
    focus: "focus:border-amber-300 focus:ring-2 focus:ring-amber-100",
  },
};

const PRESET: Record<FormPreset, { page: string; card: string; text: string; muted: string; input: string }> = {
  light: {
    page: "bg-[#F4F6FB] text-slate-900",
    card: "border-slate-200/80 bg-white",
    text: "text-slate-900",
    muted: "text-slate-500",
    input: "border-slate-200 bg-white text-slate-900",
  },
  soft: {
    page: "bg-[#F7F3EE] text-stone-900",
    card: "border-stone-200 bg-[#FFFCF8]",
    text: "text-stone-900",
    muted: "text-stone-500",
    input: "border-stone-200 bg-white text-stone-900",
  },
  clean: {
    page: "bg-white text-zinc-900",
    card: "border-zinc-200 bg-white shadow-none",
    text: "text-zinc-900",
    muted: "text-zinc-500",
    input: "border-zinc-200 bg-white text-zinc-900",
  },
  dark: {
    page: "bg-[#0B132B] text-slate-100",
    card: "border-slate-700 bg-[#111827]",
    text: "text-slate-100",
    muted: "text-slate-400",
    input: "border-slate-600 bg-slate-900 text-slate-100",
  },
};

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
  const theme = PRESET[look.preset] || PRESET.light;
  const accent = ACCENT[look.accent] || ACCENT.sky;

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
    <div className={`min-h-screen ${theme.page}`}>
      <div className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-10 sm:px-6">
        {children}
        <p className={`mt-8 text-center text-[11px] ${theme.muted}`}>
          Powered by{" "}
          <a
            href="https://jnsystem.app"
            className="font-medium underline-offset-2 hover:underline"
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
        <p className={`text-xs font-semibold uppercase tracking-[0.14em] ${theme.muted}`}>
          {businessName}
        </p>
      )}
      {logoUrl ? (
        <p className={`text-sm font-medium ${theme.muted}`}>{businessName}</p>
      ) : null}
    </div>
  );

  if (done) {
    return shell(
      <div className={`rounded-2xl border p-8 text-center shadow-sm ${theme.card}`}>
        {brandHeader}
        <h1 className={`mt-4 text-2xl font-semibold tracking-tight ${theme.text}`}>
          Thank you
        </h1>
        <p className={`mt-3 text-sm leading-relaxed ${theme.muted}`}>
          {successMessage ||
            "We received your submission and will be in touch."}
        </p>
      </div>,
    );
  }

  return shell(
    <div className={`rounded-2xl border p-6 shadow-sm sm:p-8 ${theme.card}`}>
      {brandHeader}
      <h1 className={`mt-4 text-center text-2xl font-semibold tracking-tight ${theme.text}`}>
        {headline?.trim() || formName}
      </h1>
      <p className={`mt-2 text-center text-sm leading-relaxed ${theme.muted}`}>
        {description?.trim() ||
          `Send a message to ${businessName}. We’ll follow up soon.`}
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-4">
        {enabledFields.map((field) => (
          <div key={field.id} className="flex flex-col gap-1.5">
            <label className={`text-sm font-medium ${theme.text}`}>
              {field.label}
              {field.required ? (
                <span className={theme.muted}> *</span>
              ) : null}
            </label>
            {field.type === "textarea" ? (
              <textarea
                value={values[field.id] || ""}
                onChange={(e) => setField(field.id, e.target.value)}
                rows={4}
                required={field.required}
                maxLength={2000}
                className={`rounded-xl border px-3.5 py-3 text-sm outline-none transition focus:ring-2 ${theme.input} ${accent.focus}`}
              />
            ) : field.type === "phone" ? (
              <div className={`rounded-xl border px-1 py-1 ${theme.input}`}>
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
                className={`rounded-xl border px-3.5 py-3 text-sm outline-none transition focus:ring-2 ${theme.input} ${accent.focus}`}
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
          className={`w-full rounded-xl px-4 py-3 text-sm font-semibold text-white transition disabled:opacity-60 min-h-[44px] ${accent.button}`}
        >
          {isPending ? "Sending…" : "Submit"}
        </button>
      </form>
    </div>,
  );
}
