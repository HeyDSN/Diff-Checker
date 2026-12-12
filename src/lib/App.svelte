<script lang="ts">
  import "../app.css";
  import { onMount } from "svelte";
  import { createTwoFilesPatch } from "diff";
  import DiffView, { type DiffStats } from "$lib/DiffView.svelte";
  import InputView from "$lib/InputView.svelte";
  import Icon, { type IconName } from "$lib/Icon.svelte";
  import logoUrl from "$lib/assets/logo.svg?inline";
  import { COMMON_LANGUAGES, languageFromContent, languageFromName, languageLabel, otherLanguages } from "$lib/languages";
  import { normalizePair } from "$lib/normalize";
  import { settings, persistSettings, isDark, applyRootClasses, type DiffPrecision, type ThemeMode, type UiStyle } from "$lib/settings.svelte";
  import { cliFiles, onFileDrop, openExternal, pickFile, readFile, saveTextAs, setWindowTitle, type LoadedFile } from "$lib/files";

  type Side = "left" | "right";

  interface Pane {
    text: string;
    name: string;
    path: string;
  }

  let left = $state<Pane>({ text: "", name: "", path: "" });
  let right = $state<Pane>({ text: "", name: "", path: "" });
  let language = $state("plaintext");
  let languageLocked = $state(false); // true once the user picks a language by hand
  let stats = $state<DiffStats>({ changes: 0, added: 0, removed: 0, computed: false });
  let toast = $state<{ kind: "ok" | "error"; text: string } | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  let dragSide = $state<Side | null>(null);
  let dragCount = $state(0);
  const initialSystemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  // Before the first render: a dark page must never paint (and animate from) the light palette.
  applyRootClasses(isDark(initialSystemDark));
  let systemDark = $state(initialSystemDark);
  let view: ReturnType<typeof DiffView> | undefined = $state();
  // Input mode (two plain editors) until "Find difference"; with Live diff on, always the diff view.
  let comparing = $state(false);
  const showDiff = $derived(settings.liveDiff || comparing);

  const dark = $derived(isDark(systemDark));
  const term = $derived(settings.style === "terminal");
  const monacoTheme = $derived(`${settings.style}-${dark ? "dark" : "light"}`);
  /** Labels are written lowercase (terminal style); modern style shows them in sentence case. */
  const L = (text: string) => (term ? text : text.charAt(0).toUpperCase() + text.slice(1));
  const structured = $derived(language === "json" || language === "yaml");

  // Transforms applied only to what is displayed; the source text is never modified.
  const shown = $derived.by(() => {
    let l = left.text;
    let r = right.text;
    let lNote: { message: string; label: string } | undefined;
    let rNote: { message: string; label: string } | undefined;
    let normalizeSkipped = false;
    if (structured && settings.normalize) {
      const fmt = language as "json" | "yaml";
      const [a, b] = normalizePair(l, r, fmt);
      normalizeSkipped = Boolean(a.precisionWarning || b.precisionWarning);
      l = a.text;
      r = b.text;
      lNote = a.precisionWarning ? { message: a.precisionWarning, label: "normalize skipped" }
        : a.error ? { message: a.error, label: "parse error" } : undefined;
      rNote = b.precisionWarning ? { message: b.precisionWarning, label: "normalize skipped" }
        : b.error ? { message: b.error, label: "parse error" } : undefined;
    }
    if (settings.ignoreCase) {
      l = l.toLowerCase();
      r = r.toLowerCase();
    }
    return { l, r, lNote, rNote, normalizeSkipped };
  });
  const transformed = $derived((structured && settings.normalize) || settings.ignoreCase);
  const empty = $derived(!left.text && !right.text);
  const identical = $derived(!empty && stats.computed && stats.changes === 0);

  $effect(() => {
    // Persist every setting change.
    JSON.stringify(settings);
    persistSettings();
  });

  $effect(() => {
    const names = [left.name, right.name].filter(Boolean);
    const title = names.length ? `${left.name || "Original"} ↔ ${right.name || "Changed"} — Diff Checker` : "Diff Checker";
    setWindowTitle(title).catch(() => {});
  });

  function notify(kind: "ok" | "error", text: string) {
    toast = { kind, text };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast = null), kind === "error" ? 5000 : 2200);
  }

  function detectLanguage(name?: string, text?: string) {
    if (languageLocked) return;
    const byName = name ? languageFromName(name) : undefined;
    const byContent = text ? languageFromContent(text) : undefined;
    const next = byName ?? byContent;
    if (next) language = next;
  }

  function setPane(side: Side, file: LoadedFile) {
    const pane = { text: file.content, name: file.name, path: file.path };
    if (side === "left") left = pane;
    else right = pane;
    detectLanguage(file.name, file.content);
  }

  async function openFile(side: Side) {
    try {
      const f = await pickFile();
      if (f) setPane(side, f);
    } catch (e) {
      notify("error", String(e));
    }
  }

  async function loadFiles(pending: LoadedFile[] | Promise<LoadedFile[]>, side: Side) {
    try {
      const files = await pending;
      if (files.length >= 2) {
        setPane("left", files[0]);
        setPane("right", files[1]);
        compare(); // two files at once: show the result straight away
      } else if (files.length === 1) {
        setPane(side, files[0]);
      }
    } catch (e) {
      notify("error", String(e));
    }
  }

  function onEdit(side: Side, text: string) {
    if (transformed) return;
    const pane = side === "left" ? left : right;
    pane.text = text;
    if (!pane.name) detectLanguage(undefined, text);
  }

  function compare() {
    if (empty) return;
    stats = { changes: 0, added: 0, removed: 0, computed: false };
    comparing = true;
  }

  function editInput() {
    comparing = false;
  }

  function swap() {
    [left, right] = [right, left];
  }

  function clearAll() {
    left = { text: "", name: "", path: "" };
    right = { text: "", name: "", path: "" };
    languageLocked = false;
    language = "plaintext";
    comparing = false;
  }

  function clearSide(side: Side) {
    if (side === "left") left = { text: "", name: "", path: "" };
    else right = { text: "", name: "", path: "" };
  }

  function patch(): string {
    return createTwoFilesPatch(left.name || "original", right.name || "changed", shown.l, shown.r, "", "", {
      context: 3,
    });
  }

  async function copyPatch() {
    try {
      await navigator.clipboard.writeText(patch());
      notify("ok", "Unified diff copied to clipboard");
    } catch (e) {
      notify("error", `Copy failed: ${e}`);
    }
  }

  async function savePatch() {
    try {
      const base = (right.name || left.name || "changes").replace(/\.[^.]+$/, "");
      const path = await saveTextAs(`${base}.diff`, patch());
      if (path) notify("ok", `Saved ${path}`);
    } catch (e) {
      notify("error", String(e));
    }
  }

  function cycleTheme() {
    const order: ThemeMode[] = ["system", "dark", "light"];
    settings.theme = order[(order.indexOf(settings.theme) + 1) % order.length];
  }

  function lineCount(text: string) {
    if (!text) return 0;
    return text.split("\n").length;
  }

  function fmt(n: number) {
    return n.toLocaleString("en-US");
  }

  function onKey(e: KeyboardEvent) {
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === "F7") {
      e.preventDefault();
      e.stopPropagation();
      view?.goToDiff(e.shiftKey ? "previous" : "next");
    } else if (mod && e.key === "Enter" && !settings.liveDiff) {
      e.preventDefault();
      e.stopPropagation();
      if (comparing) editInput();
      else compare();
    } else if (mod && e.key.toLowerCase() === "o") {
      e.preventDefault();
      e.stopPropagation();
      openFile(e.shiftKey ? "right" : "left");
    } else if (mod && e.shiftKey && e.key.toLowerCase() === "s") {
      e.preventDefault();
      e.stopPropagation();
      savePatch();
    } else if (mod && e.shiftKey && e.key.toLowerCase() === "c") {
      e.preventDefault();
      e.stopPropagation();
      copyPatch();
    } else if (mod && (e.key === "=" || e.key === "+")) {
      e.preventDefault();
      settings.fontSize = Math.min(24, settings.fontSize + 1);
    } else if (mod && e.key === "-") {
      e.preventDefault();
      settings.fontSize = Math.max(10, settings.fontSize - 1);
    } else if (mod && e.key === "0") {
      e.preventDefault();
      settings.fontSize = 13;
    }
  }

  onMount(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    systemDark = mq.matches;
    const onMq = (e: MediaQueryListEvent) => (systemDark = e.matches);
    mq.addEventListener("change", onMq);
    window.addEventListener("keydown", onKey, true);

    const sideAt = (x: number): Side => (x < window.innerWidth / 2 ? "left" : "right");
    const unlisten = onFileDrop((e) => {
      if (e.type === "over") {
        dragCount = e.count;
        dragSide = sideAt(e.x);
      } else if (e.type === "drop") {
        dragSide = null;
        loadFiles(e.files, sideAt(e.x));
      } else {
        dragSide = null;
      }
    });

    cliFiles()
      .then((paths) => loadFiles(Promise.all(paths.map(readFile)), "left"))
      .catch(() => {});

    return () => {
      mq.removeEventListener("change", onMq);
      window.removeEventListener("keydown", onKey, true);
      unlisten();
    };
  });

  $effect(() => {
    applyRootClasses(dark);
  });

  type SwitchKey = "liveDiff" | "ignoreWhitespace" | "ignoreCase" | "collapseUnchanged" | "wordWrap";
  const switches: { key: SwitchKey; label: string; hint: string }[] = [
    { key: "liveDiff", label: "live diff", hint: "Update the diff while you type or paste. Off: edit both sides, then press Find difference" },
    { key: "ignoreWhitespace", label: "ignore whitespace", hint: "Spacing and indentation differences are not shown as changes" },
    { key: "ignoreCase", label: "ignore case", hint: "Compare as lowercase (the view becomes read-only)" },
    { key: "collapseUnchanged", label: "hide unchanged", hint: "Collapse unchanged regions, keeping 3 lines of context" },
    { key: "wordWrap", label: "wrap lines", hint: "Wrap long lines instead of scrolling sideways" },
  ];
  const precisions: { id: DiffPrecision; label: string; hint: string }[] = [
    { id: "smart", label: "smart", hint: "VS Code style: a mostly-changed word is highlighted whole" },
    { id: "word", label: "word", hint: "Highlight whole changed words" },
    { id: "char", label: "char", hint: "Highlight only the characters that differ" },
  ];
  const styles: { id: UiStyle; label: string }[] = [
    { id: "modern", label: "modern" },
    { id: "terminal", label: "terminal" },
  ];
  const REPO_URL = "https://github.com/HeyDSN/Diff-Checker";
  const themeIcon: Record<ThemeMode, IconName> = { system: "monitor", dark: "moon", light: "sun" };
</script>

{#snippet paneHeader(side: Side, pane: Pane, note: { message: string; label: string } | undefined)}
  <div class="pane-head">
    {#if term}
      <span class={side === "left" ? "text-del" : "text-add"}>[{side === "left" ? "A" : "B"}]</span>
    {:else}
      <span class="badge {side === 'left' ? 'badge-a' : 'badge-b'}">{side === "left" ? "A" : "B"}</span>
    {/if}
    <span class="name min-w-0 flex-1 truncate" title={pane.path}>{pane.name || L(side === "left" ? "original" : "changed")}</span>
    {#if note}
      <span class="flex items-center gap-1 truncate text-warn" title={note.message}>
        {#if term}!{:else}<Icon name="alert" size={13} />{/if}
        {L(note.label)}
      </span>
    {/if}
    <span class="shrink-0 text-[11px] text-mut tabular-nums">
      {#if term}{fmt(lineCount(pane.text))}L · {fmt(pane.text.length)}c{:else}{fmt(lineCount(pane.text))} lines · {fmt(pane.text.length)} chars{/if}
    </span>
    <button class="pane-btn" title="Open file ({side === 'left' ? 'Ctrl+O' : 'Ctrl+Shift+O'})" onclick={() => openFile(side)}>
      {#if !term}<Icon name="folder" size={13} />{/if}{L("open")}
    </button>
    {#if pane.text}
      <button class="pane-btn pane-btn-danger" title="Clear this side" onclick={() => clearSide(side)}>
        {#if !term}<Icon name="x" size={13} />{/if}{L("clear")}
      </button>
    {/if}
  </div>
{/snippet}

{#snippet action(icon: IconName, glyph: string, label: string, hint: string, run: () => void, danger = false)}
  <button class="act" class:act-danger={danger} title={hint} onclick={run} disabled={empty}>
    {#if term}<b>{glyph}</b>{:else}<Icon name={icon} size={14} />{/if}
    {L(label)}
  </button>
{/snippet}

<div class="term flex h-screen flex-col">
  <!-- Header -->
  <header class="hdr flex items-center gap-3 border-b">
    {#if term}
      <h1 class="font-bold text-acc"><span class="text-mut">$&nbsp;</span>diff-checker</h1>
      <span class="text-[11px] text-mut" title="No network access. Your text never leaves this computer.">[offline]</span>
    {:else}
      <img src={logoUrl} alt="" class="size-7" />
      <h1 class="text-[15px] font-semibold tracking-tight text-strong">Diff Checker</h1>
      <span class="offline" title="No network access. Your text never leaves this computer."><Icon name="shield" size={12} /> 100% offline</span>
    {/if}

    <div class="ml-auto flex items-center gap-3 tabular-nums">
      {#if !empty && showDiff}
        {#if identical}
          <span class="identical">{#if term}✓{:else}<Icon name="check" size={13} />{/if} {L("identical")}</span>
        {:else if stats.computed}
          <span class="stat text-add">+{fmt(stats.added)}</span>
          <span class="stat text-del">{term ? "-" : "−"}{fmt(stats.removed)}</span>
          <span class="text-mut">{fmt(stats.changes)} {stats.changes === 1 ? "change" : "changes"}</span>
        {/if}
        <span class="flex">
          <button class="link px-1" title="Previous change (Shift+F7)" disabled={!stats.changes} onclick={() => view?.goToDiff("previous")}>↑</button>
          <button class="link px-1" title="Next change (F7)" disabled={!stats.changes} onclick={() => view?.goToDiff("next")}>↓</button>
        </span>
      {/if}
      {#if term}
        <button class="link" title="Switch theme" onclick={cycleTheme}>theme:{settings.theme}</button>
        <a class="link" href={REPO_URL} target="_blank" rel="noopener noreferrer" onclick={openExternal} title="Source code on GitHub">github</a>
      {:else}
        <button class="link grid size-7 place-items-center" title="Theme: {settings.theme}" onclick={cycleTheme}><Icon name={themeIcon[settings.theme]} /></button>
        <a class="link grid size-7 place-items-center" href={REPO_URL} target="_blank" rel="noopener noreferrer" onclick={openExternal} title="Source code on GitHub">
          <Icon name="github" />
        </a>
      {/if}
    </div>
  </header>

  <main class="body flex min-h-0 flex-1">
    <!-- Settings sidebar -->
    <aside class="side">
      <div class="lbl">{term ? "# display" : "Display"}</div>
      <div class="row">
        <span>{L("layout")}</span>
        <div class="seg">
          <button class:on={settings.sideBySide} title="Side by side" onclick={() => (settings.sideBySide = true)}>{L("split")}</button>
          <button class:on={!settings.sideBySide} title="Unified (inline)" onclick={() => (settings.sideBySide = false)}>{L("unified")}</button>
        </div>
      </div>
      {#each switches as sw (sw.key)}
        <button class="row row-btn" title={sw.hint} role="switch" aria-checked={settings[sw.key]} onclick={() => (settings[sw.key] = !settings[sw.key])}>
          <span>{L(sw.label)}</span>
          {#if term}
            <span class={settings[sw.key] ? "text-acc" : "text-mut"}>{settings[sw.key] ? "[x]" : "[ ]"}</span>
          {:else}
            <span class="switch" class:switch-on={settings[sw.key]}><span class="knob"></span></span>
          {/if}
        </button>
      {/each}
      <div class="row">
        <span>{L("precision")}</span>
        <div class="seg">
          {#each precisions as p (p.id)}
            <button class:on={settings.precision === p.id} title={p.hint} onclick={() => (settings.precision = p.id)}>{L(p.label)}</button>
          {/each}
        </div>
      </div>
      <div class="row">
        <span>{L("style")}</span>
        <div class="seg">
          {#each styles as st (st.id)}
            <button class:on={settings.style === st.id} title="Interface style (saved in this browser)" onclick={() => (settings.style = st.id)}>{L(st.label)}</button>
          {/each}
        </div>
      </div>
      <div class="flex-1"></div>
      {#if structured}
        <button
          class="btn"
          class:btn-on={settings.normalize}
          title="Parse both sides, sort keys and pretty-print, so only real data changes remain"
          onclick={() => (settings.normalize = !settings.normalize)}
        >
          {#if term}{settings.normalize ? "[x]" : "[ ]"} normalize {language}{:else}<Icon name="wand" size={13} /> Normalize {language.toUpperCase()}{/if}
        </button>
      {/if}
    </aside>

    <div class="flex min-w-0 flex-1 flex-col" style="gap: var(--t-gap)">
      <!-- Language (left) and actions (right) -->
      <div class="flex items-center gap-2">
        <!-- Fully styled (appearance-none): WebKitGTK otherwise draws a native white box that ignores dark mode. -->
        <div class="relative">
          <select
            class="sel"
            value={language}
            onchange={(e) => {
              language = e.currentTarget.value;
              languageLocked = true;
            }}
            title="Syntax highlighting"
          >
            <optgroup label="Common">
              {#each COMMON_LANGUAGES as l (l.id)}
                <option value={l.id}>{l.label}</option>
              {/each}
            </optgroup>
            <optgroup label="All languages">
              {#each otherLanguages() as l (l.id)}
                <option value={l.id}>{l.label}</option>
              {/each}
            </optgroup>
          </select>
          <span class="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-mut">{#if term}▾{:else}<Icon name="down" size={14} />{/if}</span>
        </div>

        <div class="ml-auto flex items-center gap-1">
          {#if !settings.liveDiff}
            {#if comparing}
              <button class="btn mr-1" title="Back to the input editors (Ctrl+Enter)" onclick={editInput}>{L("edit input")}</button>
            {:else}
              <button class="btn btn-primary mr-1" title="Compare both sides (Ctrl+Enter)" onclick={compare} disabled={empty}>{L("find difference")}</button>
            {/if}
          {/if}
          {@render action("swap", "⇄", "swap", "Swap sides", swap)}
          {@render action("copy", "⧉", "copy diff", "Copy unified diff (Ctrl+Shift+C)", copyPatch)}
          {@render action("save", "↓", "save", "Save as .diff (Ctrl+Shift+S)", savePatch)}
          {@render action("trash", "×", "clear", "Clear both sides", clearAll, true)}
        </div>
      </div>

      <!-- Editor card -->
      <div class="card relative">
        <div class="flex border-b">
          {@render paneHeader("left", left, shown.lNote)}
          <div class="border-l"></div>
          {@render paneHeader("right", right, shown.rNote)}
        </div>

        {#if transformed && showDiff}
          <div class="border-b px-2.5 py-1 text-[11px] text-acc">
            {term ? "# t" : "T"}ransformed view ({[structured && settings.normalize ? (shown.normalizeSkipped ? "normalization skipped" : "normalized") : "", settings.ignoreCase ? "lowercased" : ""]
              .filter(Boolean)
              .join(", ")}): editing disabled until you turn it off
          </div>
        {/if}

        <div class="min-h-0 flex-1">
          {#if !showDiff}
            <InputView
              left={left.text}
              right={right.text}
              {language}
              wordWrap={settings.wordWrap}
              fontSize={settings.fontSize}
              theme={monacoTheme}
              {onEdit}
            />
          {:else}
            <DiffView
              bind:this={view}
              original={shown.l}
              modified={shown.r}
              {language}
              readOnly={transformed || !settings.liveDiff}
              sideBySide={settings.sideBySide}
              ignoreWhitespace={settings.ignoreWhitespace}
              wordWrap={settings.wordWrap}
              collapseUnchanged={settings.collapseUnchanged}
              precision={settings.precision}
              fontSize={settings.fontSize}
              theme={monacoTheme}
              {onEdit}
              onStats={(s) => (stats = s)}
            />
          {/if}
        </div>

        <!-- Drop overlay -->
        {#if dragSide}
          <div class="pointer-events-none absolute inset-2 flex gap-2">
            {#if dragCount >= 2}
              <div class="drop drop-on flex-1">drop to compare {dragCount > 2 ? "the first 2" : "both"} files</div>
            {:else}
              <div class="drop flex-1" class:drop-on={dragSide === "left"}>drop as [A] original</div>
              <div class="drop flex-1" class:drop-on={dragSide === "right"}>drop as [B] changed</div>
            {/if}
          </div>
        {/if}

        {#if toast}
          <div class="toast" class:toast-error={toast.kind === "error"}>
            <span>{toast.kind === "error" ? "!" : "✓"}</span>
            <span class="truncate">{toast.text}</span>
          </div>
        {/if}
      </div>
    </div>
  </main>

  <!-- Status bar -->
  <footer class="foot relative flex items-center gap-3.5 text-[11px] text-mut">
    <!-- Centered credit (plain text; the only link is the GitHub icon in the header) -->
    <span class="credit">
      {#if term}// crafted with <span class="heart">♥</span> in indonesia{:else}Crafted with <span class="heart">♥</span> in Indonesia{/if}
    </span>
    {#if term}
      <span>{languageLabel(language).toLowerCase()}</span>
      <span>utf-8</span>
      <span>{settings.fontSize}px</span>
      <span class="ml-auto">{settings.liveDiff ? "" : "C-Enter compare · "}F7 next · S-F7 prev · C-o open · C-+/- zoom</span>
    {:else}
      <span>{languageLabel(language)}</span>
      <span>UTF-8</span>
      <span>Font {settings.fontSize}px</span>
      <span class="ml-auto">{settings.liveDiff ? "" : "Ctrl+Enter compare · "}F7 next · Shift+F7 prev · Ctrl+O open · Ctrl +/− zoom</span>
    {/if}
  </footer>
</div>

<style>
  /* Classic and terminal looks: colours, font and radii come from the --t-* variables in app.css. */
  .term {
    background: var(--t-bg);
    color: var(--t-fg);
    font-family: var(--t-font);
    font-size: var(--t-size);
    line-height: 1.45;
  }
  .hdr {
    padding: var(--t-head-py) var(--t-head-px);
  }
  .body {
    gap: var(--t-pad);
    padding: var(--t-pad);
  }
  .foot {
    padding: 4px var(--t-head-px) 6px;
  }
  :global(html.terminal) .foot {
    border-top: 1px solid var(--t-line);
  }
  .identical {
    display: flex;
    align-items: center;
    gap: 4px;
    color: var(--t-add);
  }
  :global(html:not(.terminal)) .identical {
    border-radius: 999px;
    padding: 3px 10px;
    font-weight: 500;
    background: color-mix(in srgb, var(--t-add) 12%, transparent);
  }
  .text-strong,
  .name {
    color: var(--t-strong);
  }
  :global(html:not(.terminal)) .name {
    font-weight: 500;
  }
  .badge {
    display: grid;
    width: 20px;
    height: 20px;
    flex-shrink: 0;
    place-items: center;
    border-radius: 6px;
    font-size: 10px;
    font-weight: 700;
  }
  .badge-a {
    background: color-mix(in srgb, var(--t-del) 15%, transparent);
    color: var(--t-del);
  }
  .badge-b {
    background: color-mix(in srgb, var(--t-add) 15%, transparent);
    color: var(--t-add);
  }
  .offline {
    display: flex;
    align-items: center;
    gap: 4px;
    border-radius: 999px;
    padding: 2px 8px;
    font-size: 11px;
    font-weight: 500;
    background: color-mix(in srgb, var(--t-add) 12%, transparent);
    color: var(--t-add);
  }
  :global(html:not(.terminal)) .stat {
    border-radius: 999px;
    padding: 2px 8px;
    font-weight: 600;
    background: color-mix(in srgb, currentColor 12%, transparent);
  }
  .switch {
    position: relative;
    width: 32px;
    height: 18px;
    flex-shrink: 0;
    border-radius: 999px;
    background: var(--t-line);
    transition: background 0.15s;
  }
  .switch-on {
    background: var(--t-acc);
  }
  .knob {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 14px;
    height: 14px;
    border-radius: 999px;
    background: #fff;
    box-shadow: 0 1px 2px #0003;
    transition: transform 0.15s;
  }
  .switch-on .knob {
    transform: translateX(14px);
  }
  .term :global(.border-b),
  .term :global(.border-t),
  .term :global(.border-l) {
    border-color: var(--t-line);
  }
  .text-mut {
    color: var(--t-mut);
  }
  .text-acc {
    color: var(--t-acc);
  }
  .text-add {
    color: var(--t-add);
  }
  .text-del {
    color: var(--t-del);
  }
  .text-warn {
    color: var(--t-warn);
  }
  button {
    cursor: pointer;
  }
  button:disabled {
    cursor: default;
    opacity: 0.4;
  }
  .link {
    color: var(--t-mut);
  }
  .link:not(:disabled):hover {
    color: var(--t-acc);
  }
  .credit {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    white-space: nowrap;
    font-family: "Manrope Variable", var(--font-sans);
    font-size: 13px;
    font-weight: 500;
    letter-spacing: 0.01em;
    color: var(--t-fg);
    opacity: 0.8;
    pointer-events: none;
  }
  :global(html.terminal) .credit {
    font-family: var(--font-mono);
    font-size: 12.5px;
    letter-spacing: 0;
  }
  .heart {
    font-style: normal;
    color: var(--t-del);
  }
  /* Small bordered buttons in the pane headers, so they read as clickable. */
  .pane-btn {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border: 1px solid var(--t-line);
    border-radius: var(--t-radius-sm);
    background: var(--t-panel);
    color: var(--t-fg);
    font-size: 12px;
    line-height: 1.4;
    transition: color 0.15s, border-color 0.15s, background 0.15s;
  }
  .pane-btn:hover {
    border-color: var(--t-acc);
    color: var(--t-acc);
    background: var(--t-acc-dim);
  }
  .pane-btn-danger {
    color: var(--t-del);
    border-color: color-mix(in srgb, var(--t-del) 35%, var(--t-line));
  }
  .pane-btn-danger:hover {
    border-color: var(--t-del);
    color: var(--t-del);
    background: color-mix(in srgb, var(--t-del) 12%, transparent);
  }
  .side {
    width: var(--t-side-w);
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    padding: var(--t-side-pad);
    border: 1px solid var(--t-line);
    border-radius: var(--t-radius);
    background: var(--t-panel);
  }
  .lbl {
    color: var(--t-mut);
    font-size: 11px;
    padding: 2px 6px 6px;
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: var(--t-row);
    border-radius: var(--t-radius-sm);
    white-space: nowrap;
    text-align: left;
  }
  .row-btn:hover {
    background: var(--t-hover);
  }
  .seg {
    display: flex;
    border: 1px solid var(--t-line);
    border-radius: var(--t-radius-sm);
    overflow: hidden;
  }
  .seg button {
    padding: 1px 5px;
    font-size: 11px;
    color: var(--t-mut);
  }
  .seg button:hover {
    color: var(--t-fg);
  }
  .seg button.on {
    background: var(--t-acc-dim);
    color: var(--t-acc);
  }
  .btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    border: 1px solid var(--t-line);
    border-radius: var(--t-radius-sm);
    padding: 3px 8px;
    color: var(--t-fg);
    text-align: center;
    white-space: nowrap;
  }
  .btn:not(:disabled):hover {
    border-color: var(--t-acc);
    color: var(--t-acc);
  }
  .btn-on {
    border-color: var(--t-acc);
    color: var(--t-acc);
    background: var(--t-acc-dim);
  }
  .btn-primary {
    border-color: var(--t-acc);
    background: var(--t-acc);
    color: var(--t-on-acc);
  }
  .btn-primary:not(:disabled):hover {
    color: var(--t-on-acc);
    filter: brightness(1.1);
  }
  .sel {
    appearance: none;
    height: var(--t-control);
    width: 170px;
    padding: 0 22px 0 8px;
    border: 1px solid var(--t-line);
    border-radius: var(--t-radius-sm);
    background: var(--t-panel);
    color: var(--t-strong);
    font: inherit;
    outline: none;
  }
  .sel:focus {
    border-color: var(--t-acc);
  }
  .sel option,
  .sel :global(optgroup) {
    background: var(--t-panel);
    color: var(--t-fg);
  }
  .act {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 3px 7px;
    color: var(--t-mut);
    border-radius: var(--t-radius-sm);
  }
  .act b {
    font-weight: 400;
    color: var(--t-fg);
  }
  .act:not(:disabled):hover,
  .act:not(:disabled):hover b {
    color: var(--t-acc);
  }
  .act-danger:not(:disabled):hover,
  .act-danger:not(:disabled):hover b {
    color: var(--t-del);
  }
  .card {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border: 1px solid var(--t-line);
    border-radius: var(--t-radius);
    background: var(--t-card);
  }
  .pane-head {
    display: flex;
    min-width: 0;
    flex: 1;
    align-items: center;
    gap: 8px;
    padding: var(--t-pane-head);
  }
  .drop {
    display: grid;
    place-items: center;
    border: 1px dashed var(--t-line);
    border-radius: 4px;
    background: color-mix(in srgb, var(--t-bg) 75%, transparent);
    color: var(--t-mut);
    font-size: 13px;
    backdrop-filter: blur(2px);
  }
  .drop-on {
    border-color: var(--t-acc);
    color: var(--t-acc);
  }
  .toast {
    position: absolute;
    bottom: 16px;
    left: 50%;
    z-index: 20;
    display: flex;
    max-width: 80%;
    gap: 8px;
    transform: translateX(-50%);
    padding: 6px 12px;
    border: 1px solid var(--t-acc);
    border-radius: 4px;
    background: var(--t-panel);
    color: var(--t-acc);
  }
  .toast-error {
    border-color: var(--t-del);
    color: var(--t-del);
  }
</style>
