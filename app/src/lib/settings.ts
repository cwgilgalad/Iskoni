// The settings, kept in localStorage under "iskoni.settings" (no cookies), or in memory where the browser
// refuses storage. public/boot.js repeats readSettings and settingsAttributes without imports, to apply
// them before the first paint; the review settings don't change the first paint, so it leaves them out.
export type Settings = {
  v: 1;
  size: "s" | "m" | "l" | "xl";
  theme: "system" | "light" | "dark";
  face: "church" | "plain";
  english: "traditional" | "modern";
  spelling: "reading" | "manuscript";
  today: boolean;
  interlinear: boolean;
  /** Whether a word opened on the reading screen joins the daily review. */
  tapped: boolean;
  /** How many new cards a review day brings in. */
  newPerDay: 10 | 20 | 30 | 50;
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
  tapped: true,
  newPerDay: 20,
});

export const NEW_PER_DAY: readonly Settings["newPerDay"][] = [10, 20, 30, 50];

const CHOICES = {
  size: ["s", "m", "l", "xl"],
  theme: ["system", "light", "dark"],
  face: ["church", "plain"],
  english: ["traditional", "modern"],
  spelling: ["reading", "manuscript"],
} as const;

/** The saved settings; a value that is missing, broken or from another version is the default. */
export function readSettings(store: Pick<Storage, "getItem">): Settings {
  let saved: unknown;
  try {
    saved = JSON.parse(store.getItem(KEY) ?? "null");
  } catch {
    return { ...DEFAULTS };
  }
  return settingsFrom(saved);
}

/** Settings as saved, read value by value: a value that is missing, broken or from another version is the default. */
export function settingsFrom(saved: unknown): Settings {
  const out: Settings = { ...DEFAULTS };
  if (!saved || typeof saved !== "object" || (saved as { v?: unknown }).v !== 1) return out;
  const s = saved as Record<string, unknown>;
  for (const [key, allowed] of Object.entries(CHOICES) as [keyof typeof CHOICES, readonly string[]][]) {
    const value = s[key];
    if (typeof value === "string" && allowed.includes(value)) (out as Record<string, unknown>)[key] = value;
  }
  if (typeof s.today === "boolean") out.today = s.today;
  if (typeof s.interlinear === "boolean") out.interlinear = s.interlinear;
  if (typeof s.tapped === "boolean") out.tapped = s.tapped;
  if (NEW_PER_DAY.includes(s.newPerDay as Settings["newPerDay"])) out.newPerDay = s.newPerDay as Settings["newPerDay"];
  if (typeof s.last === "string") out.last = s.last;
  return out;
}

// Where the browser refuses storage (all cookies blocked for the site), reading localStorage throws; where
// it is full, writing does. The settings are then kept here, and last until the page closes.
const memory = new Map<string, string>();
const inMemory: Pick<Storage, "getItem" | "setItem"> = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => void memory.set(key, String(value)),
};

/** Where the settings are kept: localStorage, or memory where the browser refuses it or couldn't save them. */
export function settingsStore(): Pick<Storage, "getItem" | "setItem"> {
  if (memory.has(KEY)) return inMemory;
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
    inMemory.setItem(KEY, JSON.stringify(s)); // storage is full, or refuses writing (some private modes)
  }
}

/** The attributes on <html> that the styles read. */
export function settingsAttributes(s: Settings): Record<string, string> {
  return { "data-size": s.size, "data-theme": s.theme, "data-face": s.face };
}
