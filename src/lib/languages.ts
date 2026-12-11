import { monaco } from "$lib/monaco";

export interface LanguageOption {
  id: string;
  label: string;
}

/** Shown first in the dropdown, in this order. */
export const COMMON_LANGUAGES: LanguageOption[] = [
  { id: "plaintext", label: "Plain text" },
  { id: "json", label: "JSON" },
  { id: "yaml", label: "YAML" },
  { id: "xml", label: "XML" },
  { id: "html", label: "HTML" },
  { id: "css", label: "CSS" },
  { id: "scss", label: "SCSS" },
  { id: "javascript", label: "JavaScript" },
  { id: "typescript", label: "TypeScript" },
  { id: "python", label: "Python" },
  { id: "go", label: "Go" },
  { id: "rust", label: "Rust" },
  { id: "java", label: "Java" },
  { id: "kotlin", label: "Kotlin" },
  { id: "csharp", label: "C#" },
  { id: "c", label: "C" },
  { id: "cpp", label: "C++" },
  { id: "php", label: "PHP" },
  { id: "ruby", label: "Ruby" },
  { id: "swift", label: "Swift" },
  { id: "dart", label: "Dart" },
  { id: "sql", label: "SQL" },
  { id: "shell", label: "Shell" },
  { id: "powershell", label: "PowerShell" },
  { id: "dockerfile", label: "Dockerfile" },
  { id: "markdown", label: "Markdown" },
  { id: "ini", label: "INI / TOML / .env" },
  { id: "graphql", label: "GraphQL" },
  { id: "lua", label: "Lua" },
];

const EXT: Record<string, string> = {
  json: "json", jsonc: "json", json5: "json", har: "json", ipynb: "json",
  yaml: "yaml", yml: "yaml",
  xml: "xml", svg: "xml", xsd: "xml", plist: "xml", csproj: "xml",
  html: "html", htm: "html", vue: "html", svelte: "html",
  css: "css", scss: "scss", sass: "scss", less: "scss",
  js: "javascript", mjs: "javascript", cjs: "javascript", jsx: "javascript",
  ts: "typescript", mts: "typescript", cts: "typescript", tsx: "typescript",
  py: "python", pyw: "python",
  go: "go", rs: "rust", java: "java", kt: "kotlin", kts: "kotlin",
  cs: "csharp", c: "c", h: "c", cc: "cpp", cpp: "cpp", hpp: "cpp", cxx: "cpp",
  php: "php", rb: "ruby", swift: "swift", dart: "dart", sql: "sql",
  sh: "shell", bash: "shell", zsh: "shell", fish: "shell",
  ps1: "powershell", psm1: "powershell",
  md: "markdown", markdown: "markdown",
  ini: "ini", toml: "ini", env: "ini", cfg: "ini", conf: "ini", properties: "ini",
  graphql: "graphql", gql: "graphql", lua: "lua",
};

export function languageFromName(name: string): string | undefined {
  const base = name.split(/[\\/]/).pop()?.toLowerCase() ?? "";
  if (base === "dockerfile" || base.startsWith("dockerfile.")) return "dockerfile";
  if (base.startsWith(".env")) return "ini";
  const ext = base.includes(".") ? base.split(".").pop()! : "";
  if (EXT[ext]) return EXT[ext];
  // Fall back to the extensions and file names Monaco's own language definitions declare.
  for (const l of monaco.languages.getLanguages()) {
    if (l.filenames?.some((f) => f.toLowerCase() === base)) return l.id;
    if (ext && l.extensions?.some((e) => e.toLowerCase() === "." + ext)) return l.id;
  }
  return undefined;
}

/** Cheap content sniffing for pasted text. */
export function languageFromContent(text: string): string | undefined {
  const t = text.trimStart();
  if (!t) return undefined;
  if (/^[{[]/.test(t)) {
    try {
      JSON.parse(text);
      return "json";
    } catch {
      /* not JSON */
    }
  }
  if (t.startsWith("<?xml")) return "xml";
  if (/^<!doctype html|^<html/i.test(t)) return "html";
  if (/^---\s*$/m.test(t.split("\n")[0]) || /^[\w"'-]+:\s.*\n[\w"' -]+:/m.test(t.slice(0, 400))) return "yaml";
  // Shebangs and similar first-line markers, e.g. "#!/usr/bin/env python3".
  const first = t.split("\n", 1)[0];
  if (/^#!.*\b(ba|z|k|da|fi)?sh\b/.test(first)) return "shell"; // Monaco's shell definition has no first-line rule

  for (const l of monaco.languages.getLanguages()) {
    if (!l.firstLine) continue;
    try {
      if (new RegExp(l.firstLine).test(first)) return l.id;
    } catch {
      /* ignore invalid patterns */
    }
  }
  return undefined;
}

let others: LanguageOption[] | undefined;

/** Every other language Monaco can highlight, sorted by name. */
export function otherLanguages(): LanguageOption[] {
  if (others) return others;
  const common = new Set(COMMON_LANGUAGES.map((l) => l.id));
  const seen = new Set<string>();
  others = monaco.languages
    .getLanguages()
    // Skip internal variants such as "freemarker2.tag-angle.interpolation-dollar".
    .filter((l) => !l.id.includes(".") && !common.has(l.id) && !seen.has(l.id) && seen.add(l.id))
    .map((l) => {
      const name = l.aliases?.[0] ?? l.id;
      return { id: l.id, label: name.charAt(0).toUpperCase() + name.slice(1) };
    })
    .sort((a, b) => a.label.localeCompare(b.label, "en", { sensitivity: "base" }));
  return others;
}

export function languageLabel(id: string): string {
  return COMMON_LANGUAGES.find((l) => l.id === id)?.label ?? otherLanguages().find((l) => l.id === id)?.label ?? id;
}
