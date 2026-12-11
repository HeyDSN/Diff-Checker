export type ThemeMode = "system" | "light" | "dark";
/** modern: rounded sans-serif look; terminal: monospace, green on black. */
export type UiStyle = "modern" | "terminal";
/** smart: VS Code style; word: whole changed words; char: only the characters that differ. */
export type DiffPrecision = "smart" | "word" | "char";

export interface Settings {
  theme: ThemeMode;
  style: UiStyle;
  sideBySide: boolean;
  ignoreWhitespace: boolean;
  ignoreCase: boolean;
  wordWrap: boolean;
  collapseUnchanged: boolean;
  precision: DiffPrecision;
  liveDiff: boolean;
  normalize: boolean;
  fontSize: number;
}

const KEY = "localdiff.settings.v1";

const defaults: Settings = {
  theme: "system",
  style: "modern",
  sideBySide: true,
  ignoreWhitespace: false,
  ignoreCase: false,
  wordWrap: false,
  collapseUnchanged: false,
  precision: "char",
  // On: the diff updates while you type or paste. Off: edit both sides first, then press
  // "Find difference" (like diffchecker.com).
  liveDiff: true,
  normalize: false,
  fontSize: 13,
};

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    // Settings from before the precision setting had an "Exact chars" on/off switch.
    if (saved.precision === undefined && typeof saved.exactChars === "boolean") {
      saved.precision = saved.exactChars ? "char" : "smart";
    }
    delete saved.exactChars;
    if (saved.style !== "modern" && saved.style !== "terminal") delete saved.style; // e.g. old "classic"
    return { ...defaults, ...saved };
  } catch {
    return { ...defaults };
  }
}

/** Settings are stored only in the local webview storage. */
export const settings = $state<Settings>(load());

/** Whether the dark palette applies, given the theme setting and the OS preference. */
export function isDark(systemDark: boolean) {
  return settings.theme === "dark" || (settings.theme === "system" && systemDark);
}

/** Sets the style and theme classes on <html>. Also called before the first render so a dark
 * page never paints (and animates from) the light palette. */
export function applyRootClasses(dark: boolean) {
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.classList.toggle("terminal", settings.style === "terminal");
}

export function persistSettings() {
  localStorage.setItem(KEY, JSON.stringify(settings));
}
