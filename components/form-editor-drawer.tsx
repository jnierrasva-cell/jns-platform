"use client";

import { useEffect, useRef, useState } from "react";
import {
  Plus,
  X,
  GripVertical,
  Monitor,
  Smartphone,
} from "lucide-react";
import type { FormAppearance, FormField, FormPreset } from "@/lib/forms/fields";
import {
  ACCENT_PALETTE,
  BACKGROUND_PALETTE,
  DEFAULT_APPEARANCE,
  MORE_COLORS,
  PRESET_BACKGROUND,
  cardSurfaceFor,
  getContrastTextColor,
  mutedTextFor,
  normalizeHex,
  tryParseHex,
} from "@/lib/forms/fields";

export type FormDraft = {
  formId: string;
  name: string;
  headline: string;
  description: string;
  successMessage: string;
  fields: FormField[];
  slug: string;
  isPublished: boolean;
  appearance: FormAppearance;
};

const inputClass =
  "mt-1 w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-300 focus:ring-2 focus:ring-sky-100";

const secondaryBtn =
  "inline-flex min-h-[36px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50";

const primaryBtn =
  "inline-flex min-h-[40px] items-center justify-center rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60";


function ColorControl({
  label,
  hint,
  value,
  swatches,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  swatches: readonly string[];
  onChange: (hex: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState(value.replace("#", ""));
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setHexDraft(value.replace("#", ""));
  }, [value]);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  function commitRaw(raw: string) {
    const parsed = tryParseHex(raw);
    if (parsed) onChange(parsed);
  }

  return (
    <div ref={rootRef} className="relative">
      <p className="text-xs font-medium text-slate-700">{label}</p>
      {hint ? <p className="mt-0.5 text-[11px] text-slate-400">{hint}</p> : null}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {swatches.map((hex) => (
          <button
            key={hex}
            type="button"
            aria-label={hex}
            onClick={() => onChange(hex)}
            className={`h-7 w-7 rounded-full border-2 ${
              value.toLowerCase() === hex.toLowerCase() ? "border-slate-900" : "border-transparent"
            }`}
            style={{ backgroundColor: hex }}
          />
        ))}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
        >
          Custom / More Colors
        </button>
      </div>
      {open ? (
        <div className="absolute z-20 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
          <div className="grid grid-cols-8 gap-1.5">
            {MORE_COLORS.map((hex) => (
              <button
                key={`${label}-${hex}`}
                type="button"
                aria-label={hex}
                onClick={() => onChange(hex)}
                className={`h-5 w-5 rounded-full border ${
                  value.toLowerCase() === hex.toLowerCase() ? "border-slate-900" : "border-slate-200"
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <input
              type="color"
              value={normalizeHex(value)}
              onChange={(e) => onChange(e.target.value)}
              className="h-8 w-10 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
            />
            <span className="text-[11px] font-medium text-slate-500">#</span>
            <input
              value={hexDraft}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9a-fA-F]/g, "").slice(0, 6);
                setHexDraft(raw);
                commitRaw(raw);
              }}
              maxLength={6}
              placeholder="0284c7"
              className="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs font-mono uppercase text-slate-700 outline-none focus:border-sky-300"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors ${
        checked ? "border-sky-600 bg-sky-600" : "border-slate-300 bg-slate-200"
      }`}
    >
      <span
        className={`absolute top-0.5 rounded-full bg-white shadow transition-all ${
          checked ? "left-[22px]" : "left-0.5"
        }`}
        style={{ height: 18, width: 18 }}
      />
    </button>
  );
}

export function FormEditorDrawer({
  draft,
  setDraft,
  orgName,
  isPending,
  onSave,
  onClose,
  previewMode,
  setPreviewMode,
}: {
  draft: FormDraft;
  setDraft: React.Dispatch<React.SetStateAction<FormDraft | null>>;
  orgName: string;
  isPending: boolean;
  onSave: () => void;
  onClose: () => void;
  previewMode: "desktop" | "mobile";
  setPreviewMode: (m: "desktop" | "mobile") => void;
}) {
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setTimeout(() => titleRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, [draft.formId]);

  function updateField(index: number, patch: Partial<FormField>) {
    setDraft((d) => {
      if (!d) return d;
      return {
        ...d,
        fields: d.fields.map((f, i) => (i === index ? { ...f, ...patch } : f)),
      };
    });
  }

  function addCustomField() {
    const id = `custom_${Math.random().toString(36).slice(2, 8)}`;
    setDraft((d) => {
      if (!d) return d;
      return {
        ...d,
        fields: [
          ...d.fields,
          {
            id,
            label: "New question",
            type: "text",
            required: false,
            enabled: true,
          },
        ],
      };
    });
  }

  function removeField(index: number) {
    setDraft((d) => {
      if (!d) return d;
      return { ...d, fields: d.fields.filter((_, i) => i !== index) };
    });
  }

  function moveField(index: number, dir: -1 | 1) {
    setDraft((d) => {
      if (!d) return d;
      const next = [...d.fields];
      const j = index + dir;
      if (j < 0 || j >= next.length) return d;
      [next[index], next[j]] = [next[j], next[index]];
      return { ...d, fields: next };
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-900/40 backdrop-blur-[2px]">
      <div className="flex min-h-0 flex-1 flex-col bg-white shadow-2xl sm:m-3 sm:rounded-2xl lg:m-4">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
              Customize form
            </p>
            <p className="truncate text-sm font-semibold text-slate-900">
              {draft.name || "Untitled form"}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={onClose} className={secondaryBtn}>
              Cancel
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={onSave}
              className={primaryBtn}
            >
              {isPending ? "Saving…" : "Save changes"}
            </button>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-2">
          <div className="min-h-0 overflow-y-auto border-b border-slate-200 p-4 sm:p-6 lg:border-b-0 lg:border-r">
            <section className="space-y-4">
              <h2 className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                Form settings
              </h2>
              <div>
                <label className="text-xs font-medium text-slate-600">Name</label>
                <input
                  ref={titleRef}
                  value={draft.name}
                  onChange={(e) =>
                    setDraft((d) => (d ? { ...d, name: e.target.value } : d))
                  }
                  className={inputClass}
                  placeholder="Form name"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">
                  Headline
                </label>
                <input
                  value={draft.headline}
                  onChange={(e) =>
                    setDraft((d) =>
                      d ? { ...d, headline: e.target.value } : d,
                    )
                  }
                  placeholder={`e.g. Contact ${orgName}`}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">
                  Description
                </label>
                <textarea
                  value={draft.description}
                  onChange={(e) =>
                    setDraft((d) =>
                      d ? { ...d, description: e.target.value } : d,
                    )
                  }
                  rows={2}
                  placeholder="Short intro for visitors"
                  className={`${inputClass} min-h-0`}
                />
              </div>

              <div className="space-y-4">
                <ColorControl
                  label="Brand accent"
                  hint="Submit button, focus rings, and highlights."
                  value={normalizeHex(draft.appearance?.accent, DEFAULT_APPEARANCE.accent)}
                  swatches={ACCENT_PALETTE}
                  onChange={(hex) =>
                    setDraft((d) =>
                      d
                        ? { ...d, appearance: { ...(d.appearance || DEFAULT_APPEARANCE), accent: hex } }
                        : d,
                    )
                  }
                />
                <ColorControl
                  label="Form background"
                  hint="Outer page background. Text contrast updates automatically."
                  value={normalizeHex(draft.appearance?.background, DEFAULT_APPEARANCE.background)}
                  swatches={BACKGROUND_PALETTE}
                  onChange={(hex) =>
                    setDraft((d) =>
                      d
                        ? { ...d, appearance: { ...(d.appearance || DEFAULT_APPEARANCE), background: hex } }
                        : d,
                    )
                  }
                />
                <div>
                  <p className="text-xs font-medium text-slate-700">Surface preset</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(["light", "soft", "clean", "dark"] as FormPreset[]).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          setDraft((d) =>
                            d
                              ? {
                                  ...d,
                                  appearance: {
                                    ...(d.appearance || DEFAULT_APPEARANCE),
                                    preset,
                                    background: PRESET_BACKGROUND[preset],
                                  },
                                }
                              : d,
                          )
                        }
                        className={`rounded-full border px-3 py-1 text-xs font-medium capitalize ${
                          (draft.appearance?.preset || "light") === preset &&
                          normalizeHex(draft.appearance?.background) === PRESET_BACKGROUND[preset]
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-[11px] text-slate-400">
                  Public forms show a small “Powered by JNS” watermark.
                </p>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">
                  Success message
                </label>
                <textarea
                  value={draft.successMessage}
                  onChange={(e) =>
                    setDraft((d) =>
                      d ? { ...d, successMessage: e.target.value } : d,
                    )
                  }
                  rows={2}
                  className={`${inputClass} min-h-0`}
                />
              </div>
            </section>

            <section className="mt-8 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  Questions / fields
                </h2>
                <button
                  type="button"
                  onClick={addCustomField}
                  className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 underline underline-offset-2"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add question
                </button>
              </div>
              <div className="space-y-3">
                {draft.fields.map((field, index) => (
                  <div
                    key={field.id}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm"
                  >
                    <div className="flex items-start gap-2">
                      <div className="mt-2 flex flex-col gap-0.5 text-slate-300">
                        <button
                          type="button"
                          aria-label="Move up"
                          disabled={index === 0}
                          onClick={() => moveField(index, -1)}
                          className="rounded p-0.5 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30"
                        >
                          <GripVertical className="h-4 w-4 rotate-90" />
                        </button>
                        <button
                          type="button"
                          aria-label="Move down"
                          disabled={index === draft.fields.length - 1}
                          onClick={() => moveField(index, 1)}
                          className="rounded p-0.5 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30"
                        >
                          <GripVertical className="h-4 w-4 -rotate-90" />
                        </button>
                      </div>
                      <div className="min-w-0 flex-1 space-y-2.5">
                        <input
                          value={field.label}
                          onChange={(e) =>
                            updateField(index, { label: e.target.value })
                          }
                          className="w-full min-h-[40px] rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-sky-300 focus:ring-2 focus:ring-sky-100"
                          placeholder="Question label"
                        />
                        <div className="flex flex-wrap items-center gap-3">
                          <select
                            value={field.type}
                            onChange={(e) =>
                              updateField(index, {
                                type: e.target.value as FormField["type"],
                              })
                            }
                            className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                          >
                            <option value="text">Text</option>
                            <option value="email">Email</option>
                            <option value="phone">Phone</option>
                            <option value="textarea">Long text</option>
                          </select>
                          <label className="flex items-center gap-2 text-xs text-slate-600">
                            <Toggle
                              checked={field.required}
                              onChange={(v) =>
                                updateField(index, { required: v })
                              }
                              label="Required"
                            />
                            Required
                          </label>
                          <label className="flex items-center gap-2 text-xs text-slate-600">
                            <Toggle
                              checked={field.enabled !== false}
                              onChange={(v) =>
                                updateField(index, { enabled: v })
                              }
                              label="Show field"
                            />
                            Show
                          </label>
                          <button
                            type="button"
                            onClick={() => removeField(index)}
                            className="ml-auto text-xs font-medium text-red-600 hover:text-red-700"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="flex min-h-0 flex-col bg-slate-50/80 p-4 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                Live preview
              </h2>
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewMode("desktop")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                    previewMode === "desktop"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode("mobile")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                    previewMode === "mobile"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Mobile
                </button>
              </div>
            </div>

            <div
              className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto rounded-2xl p-4"
              style={{ backgroundColor: normalizeHex(draft.appearance?.background, DEFAULT_APPEARANCE.background) }}
            >
              <div
                className={`w-full rounded-2xl border shadow-sm transition-all ${
                  previewMode === "mobile" ? "max-w-[360px]" : "max-w-lg"
                }`}
                style={{
                  backgroundColor: cardSurfaceFor(normalizeHex(draft.appearance?.background, DEFAULT_APPEARANCE.background)),
                  borderColor: getContrastTextColor(normalizeHex(draft.appearance?.background, DEFAULT_APPEARANCE.background)) === "#ffffff"
                    ? "rgba(255,255,255,0.16)"
                    : "rgba(15,23,42,0.12)",
                  color: getContrastTextColor(cardSurfaceFor(normalizeHex(draft.appearance?.background, DEFAULT_APPEARANCE.background))),
                }}
              >
                <div
                  className="border-b px-5 py-4"
                  style={{
                    borderColor: getContrastTextColor(normalizeHex(draft.appearance?.background, DEFAULT_APPEARANCE.background)) === "#ffffff"
                      ? "rgba(255,255,255,0.16)"
                      : "rgba(15,23,42,0.08)",
                  }}
                >
                  <p className="text-xs font-medium uppercase tracking-wide" style={{ color: mutedTextFor(cardSurfaceFor(normalizeHex(draft.appearance?.background, DEFAULT_APPEARANCE.background))) }}>
                    {orgName}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold">
                    {draft.headline || draft.name || "Form"}
                  </h3>
                  {draft.description ? (
                    <p className="mt-1.5 text-sm leading-6" style={{ color: mutedTextFor(cardSurfaceFor(normalizeHex(draft.appearance?.background, DEFAULT_APPEARANCE.background))) }}>
                      {draft.description}
                    </p>
                  ) : null}
                </div>
                <div className="space-y-4 px-5 py-5">
                  {draft.fields
                    .filter((f) => f.enabled !== false)
                    .map((field) => (
                      <div key={field.id}>
                        <label className="text-sm font-medium" style={{ color: getContrastTextColor(cardSurfaceFor(normalizeHex(draft.appearance?.background, DEFAULT_APPEARANCE.background))) }}>
                          {field.label}
                          {field.required ? (
                            <span style={{ color: mutedTextFor(cardSurfaceFor(normalizeHex(draft.appearance?.background, DEFAULT_APPEARANCE.background))) }}> *</span>
                          ) : null}
                        </label>
                        {field.type === "textarea" ? (
                          <textarea
                            disabled
                            rows={3}
                            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-400"
                            placeholder={field.label}
                          />
                        ) : (
                          <input
                            disabled
                            type={
                              field.type === "email"
                                ? "email"
                                : field.type === "phone"
                                  ? "tel"
                                  : "text"
                            }
                            className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-400"
                            placeholder={field.label}
                          />
                        )}
                      </div>
                    ))}
                  <button
                    type="button"
                    disabled
                    className="w-full rounded-xl py-2.5 text-sm font-semibold opacity-90"
                    style={{
                      backgroundColor: normalizeHex(draft.appearance?.accent, DEFAULT_APPEARANCE.accent),
                      color: getContrastTextColor(normalizeHex(draft.appearance?.accent, DEFAULT_APPEARANCE.accent)),
                    }}
                  >
                    Submit
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
