import { expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { DEFAULTS, readSettings, settingsAttributes, settingsStore, writeSettings } from "../../src/lib/settings";
import { store } from "./helpers";

test("broken or older saved settings fall back to the defaults", () => {
  expect(readSettings(store("{not json"))).toEqual(DEFAULTS);
  expect(readSettings(store('{"v":0,"theme":"dark"}'))).toEqual(DEFAULTS);
  expect(readSettings(store('{"v":1,"theme":"dark","size":"huge"}'))).toEqual({ ...DEFAULTS, theme: "dark" });
});

test("the defaults are medium size, the system's theme, church type, traditional English and reading spelling", () => {
  expect(DEFAULTS).toEqual({ v: 1, size: "m", theme: "system", face: "church", english: "traditional",
    spelling: "reading", today: false, interlinear: false, tapped: true, newPerDay: 20 });
  expect(readSettings(store(null))).toEqual(DEFAULTS);
  expect(readSettings(store("null"))).toEqual(DEFAULTS);
  expect(readSettings(store("[1]"))).toEqual(DEFAULTS);
});

test("saved settings are read back as they were written", () => {
  const s = store(null);
  const mine = { ...DEFAULTS, size: "xl", theme: "dark", face: "plain", english: "modern", spelling: "manuscript",
    today: true, interlinear: true, last: "MATT.6", tapped: false, newPerDay: 50 } as const;
  writeSettings(mine, s);
  expect([...s.saved.keys()]).toEqual(["iskoni.settings"]);
  expect(readSettings(s)).toEqual(mine);
});

test("tapped and new cards a day default to on and 20", () => {
  expect(DEFAULTS.tapped).toBe(true);
  expect(DEFAULTS.newPerDay).toBe(20);
  expect(readSettings(store('{"v":1,"tapped":"no","newPerDay":"30"}'))).toEqual(DEFAULTS);
  expect(readSettings(store('{"v":1,"tapped":false,"newPerDay":10}'))).toEqual({ ...DEFAULTS, tapped: false, newPerDay: 10 });
});

test("new cards a day other than 10, 20, 30 or 50 is the default", () => {
  for (const n of [10, 20, 30, 50]) expect(readSettings(store(`{"v":1,"newPerDay":${n}}`)).newPerDay).toBe(n);
  for (const other of ["0", "15", "-10", "30.5", "100", "1e9", "null", "true", "[30]"]) {
    expect(readSettings(store(`{"v":1,"newPerDay":${other}}`)).newPerDay, other).toBe(20);
  }
});

test("settings saved before Plan 3 read with the new defaults", () => {
  const before = '{"v":1,"size":"l","theme":"dark","face":"plain","english":"modern","spelling":"manuscript",' +
    '"today":true,"interlinear":true,"last":"LUKE.2"}';
  expect(readSettings(store(before))).toEqual({ v: 1, size: "l", theme: "dark", face: "plain", english: "modern",
    spelling: "manuscript", today: true, interlinear: true, last: "LUKE.2", tapped: true, newPerDay: 20 });
});

test("settings become the page's attributes", () => {
  expect(settingsAttributes({ ...DEFAULTS, size: "l", theme: "dark", face: "plain" }))
    .toEqual({ "data-size": "l", "data-theme": "dark", "data-face": "plain" });
});

// public/boot.js runs before the first paint, without imports. It must set what settingsAttributes sets.
function boot(saved: string | null, storageThrows = false): Record<string, string> {
  const localStorage = {
    getItem: (key: string) => {
      if (storageThrows) throw new Error("SecurityError");
      return key === "iskoni.settings" ? saved : null;
    },
  };
  return booted(localStorage).attributes;
}

test("boot.js sets the same attributes as the app", () => {
  const cases = [null, "{not json", '{"v":0,"theme":"dark"}', '{"v":1,"theme":"dark","size":"huge"}',
    '{"v":1,"size":"xl","theme":"light","face":"plain"}', '{"v":1,"size":"s","theme":"system","face":"church"}',
    '{"v":1,"face":"fancy","theme":7}'];
  for (const saved of cases) {
    expect(boot(saved), String(saved)).toEqual(settingsAttributes(readSettings(store(saved))));
  }
  expect(boot('{"v":1,"theme":"dark"}', true)).toEqual(settingsAttributes(DEFAULTS));
});

/** The page's attributes and events after boot.js ran, with a storage that can be changed meanwhile. */
function booted(local: Pick<Storage, "getItem">) {
  const attributes: Record<string, string> = {};
  const heard: Record<string, (e: object) => void> = {};
  const addEventListener = (name: string, fn: (e: object) => void) => { heard[name] = fn; };
  const document = {
    visibilityState: "visible",
    addEventListener,
    documentElement: { setAttribute: (name: string, value: string) => { attributes[name] = value; } },
  };
  const source = readFileSync(new URL("../../public/boot.js", import.meta.url), "utf8");
  runInNewContext(source, { localStorage: local, document, window: { addEventListener } });
  return { attributes, document, heard };
}

test("a page that shows again takes the settings saved since, and not those that are the same or can't be read", () => {
  let saved = '{"v":1,"theme":"light"}';
  let refused = false;
  const { attributes, document, heard } = booted({
    getItem: () => {
      if (refused) throw new Error("SecurityError");
      return saved;
    },
  });
  // a choice made on this page that couldn't be saved stays
  attributes["data-theme"] = "dark";
  heard.visibilitychange({});
  expect(attributes["data-theme"]).toBe("dark");
  refused = true;
  heard.visibilitychange({});
  expect(attributes["data-theme"]).toBe("dark");
  refused = false;
  saved = '{"v":1,"theme":"system","size":"xl"}';
  document.visibilityState = "hidden";
  heard.visibilitychange({});
  expect(attributes["data-theme"]).toBe("dark");
  document.visibilityState = "visible";
  heard.visibilitychange({});
  expect(attributes).toEqual({ "data-theme": "system", "data-size": "xl", "data-face": "church" });
  saved = '{"v":1,"theme":"dark"}';
  heard.pageshow({ persisted: false });
  expect(attributes["data-theme"]).toBe("system");
  heard.pageshow({ persisted: true });
  expect(attributes["data-theme"]).toBe("dark");
});

/** Runs `fn` with globalThis.localStorage defined as `local` says, then puts back what was there. */
function withLocalStorage(local: PropertyDescriptor, fn: () => void) {
  const own = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, ...local });
  try {
    fn();
  } finally {
    if (own) Object.defineProperty(globalThis, "localStorage", own);
    else delete (globalThis as { localStorage?: Storage }).localStorage;
  }
}

test("the settings are kept in localStorage where the browser allows it", () => {
  const local = store('{"v":1,"theme":"dark"}');
  withLocalStorage({ value: local }, () => expect(settingsStore()).toBe(local));
});

test("where the device is full, the settings last until the page closes", async () => {
  // a fresh copy of the module, so what it remembers stays in this test
  vi.resetModules();
  const s = await import("../../src/lib/settings");
  const full = {
    getItem: () => '{"v":1,"theme":"light"}',
    setItem: () => { throw new DOMException("The quota has been exceeded.", "QuotaExceededError"); },
  };
  withLocalStorage({ value: full }, () => {
    expect(s.readSettings(s.settingsStore()).theme).toBe("light");
    s.writeSettings({ ...s.DEFAULTS, theme: "dark" }, s.settingsStore());
    expect(s.readSettings(s.settingsStore()).theme).toBe("dark");
    s.writeSettings({ ...s.readSettings(s.settingsStore()), size: "l" }, s.settingsStore());
    expect(s.readSettings(s.settingsStore())).toMatchObject({ theme: "dark", size: "l" });
  });
});

test("where the browser refuses storage, the settings last for the visit", () => {
  // blocking all cookies for a site makes reading localStorage throw
  const refused = () => {
    throw new DOMException("Access is denied for this document.", "SecurityError");
  };
  withLocalStorage({ get: refused }, () => {
    writeSettings({ ...DEFAULTS, theme: "dark" }, settingsStore());
    expect(readSettings(settingsStore()).theme).toBe("dark");
  });
});
