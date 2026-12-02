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
  accent: string;
  background: string;
};

export const PRESET_BACKGROUND: Record<FormPreset, string> = {
  light: "#f4f6fb",
  soft: "#f7f3ee",
  clean: "#ffffff",
  dark: "#0b132b",
};

export const DEFAULT_APPEARANCE: FormAppearance = {
  preset: "light",
  accent: "#0284c7",
  background: PRESET_BACKGROUND.light,
};

export const ACCENT_PALETTE = [
  "#0284c7",
  "#059669",
  "#7c3aed",
  "#e11d48",
  "#0f172a",
  "#d97706",
  "#0b132b",
  "#111827",
] as const;

export const BACKGROUND_PALETTE = [
  "#f4f6fb",
  "#f7f3ee",
  "#ffffff",
  "#0b132b",
  "#111827",
  "#f8fafc",
  "#ecfeff",
  "#fef3c7",
] as const;

export const MORE_COLORS = [
  "#0284c7", "#0ea5e9", "#38bdf8", "#0369a1",
  "#059669", "#10b981", "#34d399", "#047857",
  "#7c3aed", "#8b5cf6", "#a78bfa", "#6d28d9",
  "#e11d48", "#f43f5e", "#fb7185", "#be123c",
  "#d97706", "#f59e0b", "#fbbf24", "#b45309",
  "#0f172a", "#1e293b", "#334155", "#64748b",
  "#ffffff", "#f8fafc", "#f4f6fb", "#f7f3ee",
  "#ecfeff", "#fef3c7", "#fce7f3", "#e0e7ff",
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

export function tryParseHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const named = NAMED_ACCENT[value.trim().toLowerCase()];
  if (named) return named;
  let v = value.trim();
  if (!v) return null;
  if (!v.startsWith("#")) v = `#${v}`;
  if (/^#[0-9a-fA-F]{3}$/.test(v)) {
    v = `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
  }
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toLowerCase();
  return null;
}

export function normalizeHex(value: unknown, fallback = DEFAULT_APPEARANCE.accent): string {
  return tryParseHex(value) ?? fallback;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const normalized = tryParseHex(hex);
  if (!normalized) return null;
  return {
    r: parseInt(normalized.slice(1, 3), 16),
    g: parseInt(normalized.slice(3, 5), 16),
    b: parseInt(normalized.slice(5, 7), 16),
  };
}

export function getContrastTextColor(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return "#0f172a";
  const yiq = (rgb.r * 299 + rgb.g * 587 + rgb.b * 114) / 1000;
  return yiq >= 128 ? "#0f172a" : "#ffffff";
}

export function isDarkHex(hex: string): boolean {
  return getContrastTextColor(hex) === "#ffffff";
}

export function cardSurfaceFor(background: string): string {
  return isDarkHex(background) ? "#111827" : "#ffffff";
}

export function mutedTextFor(background: string): string {
  return isDarkHex(background) ? "#94a3b8" : "#64748b";
}

export function parseAppearance(raw: unknown): FormAppearance {
  if (!raw || typeof raw !== "object") return DEFAULT_APPEARANCE;
  const row = raw as Partial<FormAppearance>;
  const preset = PRESETS.has(row.preset as FormPreset) ? (row.preset as FormPreset) : "light";
  return {
    preset,
    accent: normalizeHex(row.accent, DEFAULT_APPEARANCE.accent),
    background: normalizeHex(row.background, PRESET_BACKGROUND[preset]),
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
