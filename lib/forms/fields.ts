export type FormField = {
  id: string;
  label: string;
  type: "text" | "email" | "phone" | "textarea";
  required: boolean;
  enabled: boolean;
};

export const DEFAULT_FORM_FIELDS: FormField[] = [
  {
    id: "name",
    label: "Full name",
    type: "text",
    required: true,
    enabled: true,
  },
  {
    id: "email",
    label: "Email",
    type: "email",
    required: true,
    enabled: true,
  },
  {
    id: "phone",
    label: "Phone",
    type: "phone",
    required: false,
    enabled: true,
  },
  {
    id: "message",
    label: "Message",
    type: "textarea",
    required: false,
    enabled: true,
  },
];

export const APPEARANCE_FIELD_ID = "__appearance";

export type FormPreset = "light" | "soft" | "clean" | "dark";

export type FormAppearance = {
  preset: FormPreset;
  accent: string; // hex, e.g. #0284c7
};

export const DEFAULT_APPEARANCE: FormAppearance = {
  preset: "light",
  accent: "#0284c7",
};

export const ACCENT_PALETTE = [
  "#0284c7", // sky
  "#059669", // emerald
  "#7c3aed", // violet
  "#e11d48", // rose
  "#0f172a", // slate
  "#d97706", // amber
  "#0B132B",
  "#111827",
] as const;

const NAMED_ACCENT: Record<string, string> = {
  sky: "#0284c7",
  emerald: "#059669",
  violet: "#7c3aed",
  rose: "#e11d48",
  slate: "#0f172a",
  amber: "#d97706",
};

const PRESETS = new Set<FormPreset>(["light", "soft", "clean", "dark"]);

export function normalizeHex(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_APPEARANCE.accent;
  const named = NAMED_ACCENT[value.trim().toLowerCase()];
  if (named) return named;
  let v = value.trim();
  if (!v.startsWith("#")) v = `#${v}`;
  if (/^#[0-9a-fA-F]{3}$/.test(v)) {
    v = `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
  }
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toLowerCase();
  return DEFAULT_APPEARANCE.accent;
}

export function parseAppearance(raw: unknown): FormAppearance {
  if (!raw || typeof raw !== "object") return DEFAULT_APPEARANCE;
  const row = raw as Partial<FormAppearance>;
  return {
    preset: PRESETS.has(row.preset as FormPreset) ? (row.preset as FormPreset) : "light",
    accent: normalizeHex(row.accent),
  };
}

export function extractAppearance(fields: FormField[] | unknown): FormAppearance {
  if (!Array.isArray(fields)) return DEFAULT_APPEARANCE;
  const meta = fields.find((f) => (f as FormField)?.id === APPEARANCE_FIELD_ID) as
    | FormField
    | undefined;
  if (!meta?.label) return DEFAULT_APPEARANCE;
  try {
    return parseAppearance(JSON.parse(meta.label));
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function stripAppearance(fields: FormField[]): FormField[] {
  return fields.filter((f) => f.id !== APPEARANCE_FIELD_ID);
}

export function withAppearance(fields: FormField[], appearance: FormAppearance): FormField[] {
  const clean = stripAppearance(fields);
  const meta: FormField = {
    id: APPEARANCE_FIELD_ID,
    label: JSON.stringify(parseAppearance(appearance)),
    type: "text",
    required: false,
    enabled: false,
  };
  return [...clean, meta];
}

export function visibleFields(fields: FormField[]): FormField[] {
  return stripAppearance(fields).filter((f) => f.enabled !== false);
}

export function normalizeFields(raw: unknown): FormField[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_FORM_FIELDS;
  const appearance = extractAppearance(raw);
  const normalized = raw
    .map((f) => {
      const row = f as Partial<FormField>;
      const id = String(row.id || "").trim();
      if (!id || id === APPEARANCE_FIELD_ID) return null;
      const type =
        row.type === "email" ||
        row.type === "phone" ||
        row.type === "textarea" ||
        row.type === "text"
          ? row.type
          : "text";
      return {
        id,
        label: String(row.label || id).trim() || id,
        type,
        required: Boolean(row.required),
        enabled: row.enabled !== false,
      } satisfies FormField;
    })
    .filter(Boolean) as FormField[];

  const base = normalized.length > 0 ? normalized : DEFAULT_FORM_FIELDS;
  return withAppearance(base, appearance);
}
