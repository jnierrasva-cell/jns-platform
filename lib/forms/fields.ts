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
export type FormAccent = "sky" | "emerald" | "violet" | "rose" | "slate" | "amber";

export type FormAppearance = {
  preset: FormPreset;
  accent: FormAccent;
};

export const DEFAULT_APPEARANCE: FormAppearance = {
  preset: "light",
  accent: "sky",
};

const PRESETS = new Set<FormPreset>(["light", "soft", "clean", "dark"]);
const ACCENTS = new Set<FormAccent>(["sky", "emerald", "violet", "rose", "slate", "amber"]);

export function parseAppearance(raw: unknown): FormAppearance {
  if (!raw || typeof raw !== "object") return DEFAULT_APPEARANCE;
  const row = raw as Partial<FormAppearance>;
  return {
    preset: PRESETS.has(row.preset as FormPreset) ? (row.preset as FormPreset) : "light",
    accent: ACCENTS.has(row.accent as FormAccent) ? (row.accent as FormAccent) : "sky",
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
