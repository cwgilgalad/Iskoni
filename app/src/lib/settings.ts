// The reader's settings, kept in localStorage under "iskoni.settings" (no cookies), or in memory where the
// browser refuses storage. public/boot.js repeats readSettings and settingsAttributes without imports, to
// apply them before the first paint.
export type Settings = {
  v: 1;
  size: "s" | "m" | "l" | "xl";
  theme: "system" | "light" | "dark";
  face: "church" | "plain";
  english: "traditional" | "modern";
  spelling: "reading" | "manuscript";
  today: boolean;
  interlinear: boolean;
  last?: string;
};

const KEY = "iskoni.settings";

export const DEFAULTS: Settings = Object.freeze({
  v: 1,
  size: "m",
  theme: "system",
  face: "church",
  english: "traditional",
  spelling: "reading",
  today: false,
  interlinear: false,
});

const CHOICES = {
  size: ["s", "m", "l", "xl"],
  theme: ["system", "light", "dark"],
  face: ["church", "plain"],
  english: ["traditional", "modern"],
  spelling: ["reading", "manuscript"],
} as const;

/** The saved settings; a value that is missing, broken or from another version is the default. */
export function readSettings(store: Pick<Storage, "getItem">): Settings {
  const out: Settings = { ...DEFAULTS };
  let saved: unknown;
  try {
    saved = JSON.parse(store.getItem(KEY) ?? "null");
  } catch {
    return out;
  }
  if (!saved || typeof saved !== "object" || (saved as { v?: unknown }).v !== 1) return out;
  const s = saved as Record<string, unknown>;
  for (const [key, allowed] of Object.entries(CHOICES) as [keyof typeof CHOICES, readonly string[]][]) {
    const value = s[key];
    if (typeof value === "string" && allowed.includes(value)) (out as Record<string, unknown>)[key] = value;
  }
  if (typeof s.today === "boolean") out.today = s.today;
  if (typeof s.interlinear === "boolean") out.interlinear = s.interlinear;
  if (typeof s.last === "string") out.last = s.last;
  return out;
}

// Where the browser refuses storage (all cookies blocked for the site), reading localStorage throws.
// The settings are then kept here, and last until the page closes.
const memory = new Map<string, string>();
const inMemory: Pick<Storage, "getItem" | "setItem"> = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => void memory.set(key, String(value)),
};

/** Where the settings are kept: localStorage, or memory where the browser refuses it. */
export function settingsStore(): Pick<Storage, "getItem" | "setItem"> {
  try {
    return globalThis.localStorage ?? inMemory;
  } catch {
    return inMemory;
  }
}

export function writeSettings(s: Settings, store: Pick<Storage, "setItem">): void {
  try {
    store.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage is full or refused (some private modes): the settings last until the page closes.
  }
}

/** The attributes on <html> that the styles read. */
export function settingsAttributes(s: Settings): Record<string, string> {
  return { "data-size": s.size, "data-theme": s.theme, "data-face": s.face };
}
