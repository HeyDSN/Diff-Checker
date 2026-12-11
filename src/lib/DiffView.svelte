<script lang="ts" module>
  export interface DiffStats {
    changes: number;
    added: number;
    removed: number;
    computed: boolean;
  }
</script>

<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import type * as Monaco from "monaco-editor";
  import { monaco } from "$lib/monaco";
  import { diffModeValue } from "../../monaco-patches.js";
  import type { DiffPrecision } from "$lib/settings.svelte";

  interface Props {
    original: string;
    modified: string;
    language: string;
    readOnly: boolean;
    sideBySide: boolean;
    ignoreWhitespace: boolean;
    wordWrap: boolean;
    collapseUnchanged: boolean;
    precision: DiffPrecision;
    fontSize: number;
    /** Monaco theme name, e.g. "terminal-dark" (see monaco.ts). */
    theme: string;
    onEdit: (side: "left" | "right", text: string) => void;
    onStats: (stats: DiffStats) => void;
  }

  let {
    original,
    modified,
    language,
    readOnly,
    sideBySide,
    ignoreWhitespace,
    wordWrap,
    collapseUnchanged,
    precision,
    fontSize,
    theme,
    onEdit,
    onStats,
  }: Props = $props();

  let host: HTMLDivElement;
  let editor: Monaco.editor.IStandaloneDiffEditor | undefined = $state();
  let leftModel: Monaco.editor.ITextModel | undefined;
  let rightModel: Monaco.editor.ITextModel | undefined;
  let syncing = false;
  // Set when a whole document arrives (paste into an empty side, replace-all, file load):
  // once the new diff is ready, show it from the top instead of where the cursor ended up.
  let revealTop = false;

  function computeStats(changes: Monaco.editor.ILineChange[] | null): DiffStats {
    if (!changes) return { changes: 0, added: 0, removed: 0, computed: false };
    let added = 0;
    let removed = 0;
    for (const c of changes) {
      if (c.modifiedEndLineNumber > 0) added += c.modifiedEndLineNumber - c.modifiedStartLineNumber + 1;
      if (c.originalEndLineNumber > 0) removed += c.originalEndLineNumber - c.originalStartLineNumber + 1;
    }
    return { changes: changes.length, added, removed, computed: true };
  }

  /** Replace model text but keep it on the undo stack. */
  function setText(model: Monaco.editor.ITextModel | undefined, text: string) {
    if (!model || model.getValue() === text) return;
    syncing = true;
    revealTop = true;
    model.pushEditOperations([], [{ range: model.getFullModelRange(), text }], () => null);
    syncing = false;
  }

  onMount(() => {
    leftModel = monaco.editor.createModel(original, language);
    rightModel = monaco.editor.createModel(modified, language);

    editor = monaco.editor.createDiffEditor(host, {
      automaticLayout: true,
      theme,
      fontFamily: getComputedStyle(document.body).getPropertyValue("--font-mono"),
      fontLigatures: false,
      // Char-level diff: the advanced algorithm marks changed characters inside each changed line.
      diffAlgorithm: "advanced",
      maxFileSize: 0,
      renderIndicators: true,
      renderMarginRevertIcon: false,
      // No overview strip on the right (about 30px of red/green change markers): it takes space.
      renderOverviewRuler: false,
      originalEditable: true,
      useInlineViewWhenSpaceIsLimited: false,
      enableSplitViewResizing: true,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      // Off: diff alignment changes scroll position, and animating that looks like the view slides.
      smoothScrolling: false,
      padding: { top: 10, bottom: 10 },
      lineNumbersMinChars: 4,
      renderLineHighlight: "all",
      stickyScroll: { enabled: false },
      unicodeHighlight: { ambiguousCharacters: false, invisibleCharacters: true },
      scrollbar: { verticalScrollbarSize: 12, horizontalScrollbarSize: 12, useShadows: false },
    });
    editor.setModel({ original: leftModel, modified: rightModel });
    editor.getOriginalEditor().updateOptions({ placeholder: "Paste original text here, or drop a file on this side…" });
    editor.getModifiedEditor().updateOptions({ placeholder: "Paste changed text here, or drop a file on this side…" });

    const toTop = () => {
      for (const ed of [editor!.getOriginalEditor(), editor!.getModifiedEditor()]) {
        ed.setScrollTop(0);
        ed.setScrollLeft(0);
      }
    };

    const watch = (model: Monaco.editor.ITextModel, side: "left" | "right") => {
      let previousLength = model.getValueLength();
      model.onDidChangeContent((e) => {
        // A single change that covers everything there was and adds at least 3 lines is a bulk paste
        // (pressing Enter in an empty editor also replaces "everything", but adds only one line break).
        const bulk =
          e.changes.length === 1 &&
          e.changes[0].rangeLength >= previousLength &&
          e.changes[0].text.split("\n").length > 2;
        if (bulk) {
          revealTop = true;
          // Paste moves the cursor to the end and scrolls there right after this event;
          // go back to the top before the next frame is drawn, so the jump is never visible.
          queueMicrotask(toTop);
        }
        previousLength = model.getValueLength();
        if (!syncing) onEdit(side, model.getValue());
      });
    };
    watch(leftModel, "left");
    watch(rightModel, "right");

    editor.onDidUpdateDiff(() => {
      onStats(computeStats(editor!.getLineChanges()));
      // The new diff adds or removes alignment space; keep the view anchored at the top.
      if (revealTop) {
        revealTop = false;
        toTop();
      }

    });
  });

  onDestroy(() => {
    editor?.dispose();
    leftModel?.dispose();
    rightModel?.dispose();
  });

  $effect(() => setText(leftModel, original));
  $effect(() => setText(rightModel, modified));

  $effect(() => {
    if (!editor) return;
    monaco.editor.setModelLanguage(leftModel!, language);
    monaco.editor.setModelLanguage(rightModel!, language);
  });

  $effect(() => {
    monaco.editor.setTheme(theme);
  });

  $effect(() => {
    if (!editor) return;
    editor.updateOptions({
      renderSideBySide: sideBySide,
      ignoreTrimWhitespace: ignoreWhitespace,
      wordWrap: wordWrap ? "on" : "off",
      diffWordWrap: wordWrap ? "on" : "off",
      hideUnchangedRegions: { enabled: collapseUnchanged, contextLineCount: 3, minimumLineCount: 6, revealLineCount: 20 },
      // Encodes precision and "ignore all whitespace" for the patched diff engine (monaco-patches.js);
      // 0 = Monaco's normal behaviour without a time limit.
      maxComputationTime: diffModeValue(precision, ignoreWhitespace),
      fontSize,
      readOnly,
      originalEditable: !readOnly,
    });
  });

  export function goToDiff(target: "next" | "previous") {
    editor?.goToDiff(target);
  }

  export function focus() {
    editor?.getModifiedEditor().focus();
  }
</script>

<!-- Stale alignment after a whole-document paste is handled in monaco-patches.js. -->
<div bind:this={host} class="h-full w-full"></div>
