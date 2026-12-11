<script lang="ts">
  // Input mode: two plain editors side by side, no live diff. Nothing is aligned or
  // recomputed while typing or pasting, so the view never shifts under the cursor.
  import { onDestroy, onMount } from "svelte";
  import type * as Monaco from "monaco-editor";
  import { monaco } from "$lib/monaco";

  interface Props {
    left: string;
    right: string;
    language: string;
    wordWrap: boolean;
    fontSize: number;
    /** Monaco theme name, e.g. "terminal-dark" (see monaco.ts). */
    theme: string;
    onEdit: (side: "left" | "right", text: string) => void;
  }

  let { left, right, language, wordWrap, fontSize, theme, onEdit }: Props = $props();

  let leftHost: HTMLDivElement;
  let rightHost: HTMLDivElement;
  let editors: Monaco.editor.IStandaloneCodeEditor[] = $state([]);
  let models: Monaco.editor.ITextModel[] = [];
  let syncing = false;

  function setText(model: Monaco.editor.ITextModel | undefined, text: string) {
    if (!model || model.getValue() === text) return;
    syncing = true;
    model.pushEditOperations([], [{ range: model.getFullModelRange(), text }], () => null);
    syncing = false;
  }

  onMount(() => {
    const make = (host: HTMLDivElement, text: string, side: "left" | "right", placeholder: string) => {
      const model = monaco.editor.createModel(text, language);
      const ed = monaco.editor.create(host, {
        model,
        automaticLayout: true,
        theme,
        fontFamily: getComputedStyle(document.body).getPropertyValue("--font-mono"),
        fontLigatures: false,
        placeholder,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        smoothScrolling: false,
        padding: { top: 10, bottom: 10 },
        lineNumbersMinChars: 4,
        renderLineHighlight: "line",
        stickyScroll: { enabled: false },
        unicodeHighlight: { ambiguousCharacters: false, invisibleCharacters: true },
        scrollbar: { verticalScrollbarSize: 12, horizontalScrollbarSize: 12, useShadows: false },
      });
      model.onDidChangeContent(() => {
        if (!syncing) onEdit(side, model.getValue());
      });
      models.push(model);
      return ed;
    };
    editors = [
      make(leftHost, left, "left", "Paste or type the original text here, or drop a file…"),
      make(rightHost, right, "right", "Paste or type the changed text here, or drop a file…"),
    ];
    editors[0].focus();
  });

  onDestroy(() => {
    editors.forEach((e) => e.dispose());
    models.forEach((m) => m.dispose());
  });

  $effect(() => setText(models[0], left));
  $effect(() => setText(models[1], right));

  $effect(() => {
    if (!editors.length) return;
    models.forEach((m) => monaco.editor.setModelLanguage(m, language));
  });

  $effect(() => {
    monaco.editor.setTheme(theme);
  });

  $effect(() => {
    for (const ed of editors) ed.updateOptions({ wordWrap: wordWrap ? "on" : "off", fontSize });
  });
</script>

<div class="flex h-full divide-x divide-zinc-200 dark:divide-white/[0.06]">
  <div bind:this={leftHost} class="h-full min-w-0 flex-1"></div>
  <div bind:this={rightHost} class="h-full min-w-0 flex-1"></div>
</div>
