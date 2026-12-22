// The settings page. Each choice is saved on this device (localStorage, no cookies) and applies at
// once: the attributes on <html> change here, and boot.js sets them on every page before the first
// paint.
import { useEffect, useRef, useState } from "preact/hooks";
import { DEFAULTS, NEW_PER_DAY, readSettings, settingsAttributes, settingsStore, writeSettings, type Settings as Saved } from "../lib/settings";
import OfflinePanel from "./OfflinePanel";
import ProgressPanel from "./ProgressPanel";
import { useReturn } from "./useReturn";

type Option = { value: string; label: string; hint?: string; sample?: string };

const SIZES: Option[] = [
  { value: "s", label: "Small" },
  { value: "m", label: "Medium" },
  { value: "l", label: "Large" },
  { value: "xl", label: "Extra large" },
];
const THEMES: Option[] = [
  { value: "system", label: "Same as this device" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];
const FACES: Option[] = [
  { value: "church", label: "Church", hint: "In the style of the manuscripts and of today's service books.", sample: "Отьче нашь" },
  { value: "plain", label: "Plain", hint: "A plain book typeface.", sample: "Отьче нашь" },
];
const ENGLISH: Option[] = [
  { value: "traditional", label: "Traditional", hint: "The King James Version, and Brenton's Septuagint for the Psalms." },
  { value: "modern", label: "Modern", hint: "The World English Bible, and Brenton's Septuagint updated (LXX2012) for the Psalms." },
];
const SPELLINGS: Option[] = [
  { value: "reading", label: "Reading spelling", hint: "Abbreviations written out, and the letters evened out." },
  { value: "manuscript", label: "Manuscript", hint: "As the scribe wrote it." },
];

type ChoiceProps = { legend: string; name: string; options: Option[]; value: string; onPick: (value: string) => void };

function Choice({ legend, name, options, value, onPick }: ChoiceProps) {
  return (
    <fieldset class="choice">
      <legend>{legend}</legend>
      {options.map((o) => {
        const id = `${name}-${o.value}`;
        return (
          <div class="option" key={o.value}>
            <input
              type="radio"
              id={id}
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onPick(o.value)}
              aria-describedby={o.hint ? `${id}-hint` : undefined}
            />
            <label for={id}>{o.label}</label>
            {o.sample && (
              <span class={`sample ${o.value}`} lang="cu" aria-hidden="true">
                {o.sample}
              </span>
            )}
            {o.hint && (
              <span id={`${id}-hint`} class="hint soft">
                {o.hint}
              </span>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}

const RADIO_NAMES = ["size", "theme", "face", "english", "spelling"] as const;
const CHECKBOX_NAMES = ["today", "interlinear", "tapped"] as const;

/**
 * What the reader changed in the form before this island ran. The server renders the form with the
 * defaults, so a control that differs from them was changed by the reader, and no handler saw it.
 */
export function changedBeforeReady(form: HTMLFormElement): Partial<Saved> {
  const patch: Record<string, unknown> = {};
  for (const name of RADIO_NAMES) {
    const picked = form.querySelector<HTMLInputElement>(`input[type="radio"][name="${name}"]:checked`);
    if (picked && picked.value !== DEFAULTS[name]) patch[name] = picked.value;
  }
  for (const name of CHECKBOX_NAMES) {
    const box = form.querySelector<HTMLInputElement>(`input[type="checkbox"]#${name}`);
    if (box && box.checked !== DEFAULTS[name]) patch[name] = box.checked;
  }
  const select = form.querySelector<HTMLSelectElement>("select#new-per-day");
  if (select && Number(select.value) !== DEFAULTS.newPerDay && NEW_PER_DAY.includes(Number(select.value) as Saved["newPerDay"])) {
    patch.newPerDay = Number(select.value);
  }
  return patch as Partial<Saved>;
}

export default function Settings() {
  const [s, setS] = useState<Saved>(DEFAULTS);
  const form = useRef<HTMLFormElement>(null);
  // the saved settings exist only in the browser: read after the first render, as the server rendered it.
  // A choice made before this ran is saved first, so the render does not set it back.
  useEffect(() => {
    const early = form.current ? changedBeforeReady(form.current) : {};
    if (Object.keys(early).length > 0) change(early);
    else setS(readSettings(settingsStore()));
  }, []);

  // come back to, it shows what was chosen since on another page
  useReturn(() => setS(readSettings(settingsStore())));

  const change = (patch: Partial<Saved>) => {
    // read again first, so what the reader saved meanwhile (the last chapter) is kept
    const next: Saved = { ...readSettings(settingsStore()), ...patch };
    writeSettings(next, settingsStore());
    for (const [name, value] of Object.entries(settingsAttributes(next))) document.documentElement.setAttribute(name, value);
    setS(next);
  };

  return (
    <>
    {/* autocomplete off: the browser neither saves nor restores these controls, so an old choice it would restore isn't taken for a new one */}
    <form class="settings" autocomplete="off" ref={form} onSubmit={(e) => e.preventDefault()}>
      <p class="soft">Saved on this device only, and used at once.</p>
      <Choice legend="Text size" name="size" options={SIZES} value={s.size} onPick={(v) => change({ size: v as Saved["size"] })} />
      <Choice legend="Theme" name="theme" options={THEMES} value={s.theme} onPick={(v) => change({ theme: v as Saved["theme"] })} />
      <Choice legend="Slavonic typeface" name="face" options={FACES} value={s.face} onPick={(v) => change({ face: v as Saved["face"] })} />
      <Choice legend="English translation" name="english" options={ENGLISH} value={s.english} onPick={(v) => change({ english: v as Saved["english"] })} />
      <fieldset class="switches">
        <legend>On the reading screen</legend>
        <p class="soft">The reading screen's switches start this way, and changing them there changes them here.</p>
        <Choice legend="Spelling" name="spelling" options={SPELLINGS} value={s.spelling} onPick={(v) => change({ spelling: v as Saved["spelling"] })} />
        <div class="option">
          <input type="checkbox" id="today" checked={s.today} onChange={(e) => change({ today: e.currentTarget.checked })} aria-describedby="today-hint" />
          <label for="today">Today's text</label>
          <span id="today-hint" class="hint soft">
            Today's Church Slavonic text under each verse.
          </span>
        </div>
        <div class="option">
          <input
            type="checkbox"
            id="interlinear"
            checked={s.interlinear}
            onChange={(e) => change({ interlinear: e.currentTarget.checked })}
            aria-describedby="interlinear-hint"
          />
          <label for="interlinear">Interlinear</label>
          <span id="interlinear-hint" class="hint soft">
            The Greek word each old word translates, under it.
          </span>
        </div>
      </fieldset>
      <fieldset>
        <legend>Daily review</legend>
        <div class="option">
          <label for="new-per-day">New cards a day</label>
          <select
            id="new-per-day"
            value={String(s.newPerDay)}
            onChange={(e) => change({ newPerDay: Number(e.currentTarget.value) as Saved["newPerDay"] })}
          >
            {NEW_PER_DAY.map((n) => (
              <option key={n} value={String(n)}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div class="option">
          <input type="checkbox" id="tapped" checked={s.tapped} onChange={(e) => change({ tapped: e.currentTarget.checked })} aria-describedby="tapped-hint" />
          <label for="tapped">Add words I tap to my review</label>
          <span id="tapped-hint" class="hint soft">
            A word you open on the reading screen comes back in your daily review. Names are left out.
          </span>
        </div>
      </fieldset>
    </form>
    {/* a file's settings replace these, and show here at once */}
    <ProgressPanel onSettings={(saved) => change(saved)} />
    <OfflinePanel />
    </>
  );
}
