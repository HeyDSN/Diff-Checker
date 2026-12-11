import type * as Monaco from "monaco-editor";
import * as entry from "./monaco-entry.js";
import EditorWorker from "monaco-esm/editor/editor.worker.js?worker&inline";
// @ts-expect-error untyped Monaco internal
import { createTokenizationSupport } from "monaco-esm/languages/features/json/tokenization.js";

// Workers are inlined into the bundle (blob URLs), so no separate worker files need to be served.
self.MonacoEnvironment = {
  getWorker() {
    return new EditorWorker();
  },
};

export const monaco = entry as unknown as typeof Monaco;

// JSON: syntax highlighting only (Monaco's tokenizer), without the JSON language service worker.
monaco.languages.register({ id: "json", extensions: [".json", ".jsonc", ".har"], aliases: ["JSON", "json"] });
monaco.languages.setTokensProvider("json", createTokenizationSupport(true));
monaco.languages.setLanguageConfiguration("json", {
  wordPattern: /(-?\d*\.\d\w*)|([^[{\]}:"',\s]+)/g,
  comments: { lineComment: "//", blockComment: ["/*", "*/"] },
  brackets: [
    ["{", "}"],
    ["[", "]"],
  ],
  autoClosingPairs: [
    { open: "{", close: "}", notIn: ["string"] },
    { open: "[", close: "]", notIn: ["string"] },
    { open: '"', close: '"', notIn: ["string"] },
  ],
});

const base = {
  // Line background is soft; changed characters inside the line are strong.
  dark: {
    "editor.background": "#0f1117",
    "editorGutter.background": "#0f1117",
    "editor.lineHighlightBackground": "#ffffff08",
    "editorLineNumber.foreground": "#4b5263",
    "editorLineNumber.activeForeground": "#9aa3b5",
    "diffEditor.insertedLineBackground": "#22c55e1f",
    "diffEditor.removedLineBackground": "#ef44441f",
    "diffEditor.insertedTextBackground": "#22c55e66",
    "diffEditor.removedTextBackground": "#ef444466",
    "diffEditorGutter.insertedLineBackground": "#22c55e33",
    "diffEditorGutter.removedLineBackground": "#ef444433",
    "diffEditor.diagonalFill": "#ffffff0d",
    "diffEditor.unchangedRegionBackground": "#161a23",
    "diffEditor.unchangedRegionForeground": "#9aa3b5",
    "scrollbarSlider.background": "#ffffff14",
    "scrollbarSlider.hoverBackground": "#ffffff24",
  },
  light: {
    "editor.background": "#ffffff",
    "editorGutter.background": "#ffffff",
    "editor.lineHighlightBackground": "#0000000a",
    "editorLineNumber.foreground": "#a0a7b4",
    "editorLineNumber.activeForeground": "#4b5263",
    "diffEditor.insertedLineBackground": "#16a34a14",
    "diffEditor.removedLineBackground": "#dc262614",
    "diffEditor.insertedTextBackground": "#16a34a47",
    "diffEditor.removedTextBackground": "#dc262640",
    "diffEditorGutter.insertedLineBackground": "#16a34a29",
    "diffEditorGutter.removedLineBackground": "#dc262629",
    "diffEditor.diagonalFill": "#0000000d",
    "diffEditor.unchangedRegionBackground": "#f3f4f6",
    "diffEditor.unchangedRegionForeground": "#4b5263",
  },
};

// Terminal style: same diff colours on the terminal palette backgrounds (see app.css).
const terminal = {
  dark: {
    ...base.dark,
    "editor.background": "#0b0e0b",
    "editorGutter.background": "#0b0e0b",
    "editorLineNumber.foreground": "#3b463b",
    "diffEditor.unchangedRegionBackground": "#111611",
  },
  light: { ...base.light, "editor.background": "#fbfcf9", "editorGutter.background": "#fbfcf9" },
};

monaco.editor.defineTheme("modern-dark", { base: "vs-dark", inherit: true, rules: [], colors: base.dark });
monaco.editor.defineTheme("modern-light", { base: "vs", inherit: true, rules: [], colors: base.light });
monaco.editor.defineTheme("terminal-dark", { base: "vs-dark", inherit: true, rules: [], colors: terminal.dark });
monaco.editor.defineTheme("terminal-light", { base: "vs", inherit: true, rules: [], colors: terminal.light });
