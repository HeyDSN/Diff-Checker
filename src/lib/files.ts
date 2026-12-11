// File access for both builds: the Tauri desktop app (real paths through Rust commands)
// and plain browsers, e.g. `pnpm dev` (browser file picker, drag-and-drop and downloads).
import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";

export interface LoadedFile {
  path: string;
  name: string;
  content: string;
}

export const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const MAX_FILE_BYTES = 50 * 1024 * 1024;

/**
 * Click handler for external links. A Tauri window does not open new windows for
 * target="_blank", so the desktop app hands the URL to the system browser instead.
 * Allowed URLs are listed in src-tauri/capabilities/default.json.
 */
export function openExternal(e: MouseEvent) {
  if (!isTauri) return; // browsers follow the link themselves
  e.preventDefault();
  const url = (e.currentTarget as HTMLAnchorElement).href;
  openUrl(url).catch((err) => console.error("Could not open link:", err));
}

export function readFile(path: string): Promise<LoadedFile> {
  return invoke<LoadedFile>("read_text_file", { path });
}

/** Browser: read a File the same way the Rust side does (size limit, binary check). */
export async function readBrowserFile(file: File): Promise<LoadedFile> {
  if (file.size > MAX_FILE_BYTES) throw new Error(`${file.name} is larger than 50 MB`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.subarray(0, 8192).includes(0)) throw new Error(`${file.name} looks like a binary file`);
  return { path: file.name, name: file.name, content: new TextDecoder().decode(bytes) };
}

function browserPick(): Promise<LoadedFile | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return resolve(null);
      readBrowserFile(f).then(resolve, reject);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

export async function pickFile(): Promise<LoadedFile | null> {
  if (!isTauri) return browserPick();
  const path = await open({ multiple: false, directory: false });
  if (!path || Array.isArray(path)) return null;
  return readFile(path);
}

/** Save text; returns where it went, or null if cancelled. */
export async function saveTextAs(defaultName: string, content: string): Promise<string | null> {
  if (!isTauri) {
    const url = URL.createObjectURL(new Blob([content], { type: "text/x-diff" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = defaultName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return `Downloads/${defaultName}`;
  }
  const path = await save({
    defaultPath: defaultName,
    filters: [{ name: "Patch", extensions: ["diff", "patch"] }],
  });
  if (!path) return null;
  await invoke("write_text_file", { path, content });
  return path;
}

export async function cliFiles(): Promise<string[]> {
  return isTauri ? invoke<string[]>("cli_files") : [];
}

export async function setWindowTitle(title: string) {
  document.title = title;
  if (!isTauri) return;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  await getCurrentWindow().setTitle(title);
}

export type DropEvent =
  | { type: "over"; x: number; count: number }
  | { type: "drop"; x: number; files: LoadedFile[] | Promise<LoadedFile[]> }
  | { type: "leave" };

/**
 * Listen for files dragged onto the window. `x` is in CSS pixels.
 * Returns an unsubscribe function.
 */
export function onFileDrop(handler: (e: DropEvent) => void): () => void {
  if (isTauri) {
    let count = 0;
    const unlisten = import("@tauri-apps/api/webview").then(({ getCurrentWebview }) =>
      getCurrentWebview().onDragDropEvent((event) => {
        const p = event.payload;
        if (p.type === "enter") count = p.paths.length;
        if (p.type === "enter" || p.type === "over") {
          handler({ type: "over", x: p.position.x / window.devicePixelRatio, count });
        } else if (p.type === "drop") {
          handler({ type: "drop", x: p.position.x / window.devicePixelRatio, files: Promise.all(p.paths.slice(0, 2).map(readFile)) });
        } else {
          handler({ type: "leave" });
        }
      }),
    );
    return () => void unlisten.then((f) => f());
  }

  const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes("Files") ?? false;
  const over = (e: DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    // Item count is available during drag in Chromium and Firefox.
    handler({ type: "over", x: e.clientX, count: e.dataTransfer?.items.length ?? 1 });
  };
  const leave = (e: DragEvent) => {
    // relatedTarget is null only when the pointer leaves the window.
    if (e.relatedTarget === null) handler({ type: "leave" });
  };
  const drop = (e: DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    const files = Array.from(e.dataTransfer?.files ?? []).slice(0, 2);
    handler({ type: "drop", x: e.clientX, files: Promise.all(files.map(readBrowserFile)) });
  };
  // Capture phase, so Monaco's own drop handling never sees file drops.
  window.addEventListener("dragenter", over, true);
  window.addEventListener("dragover", over, true);
  window.addEventListener("dragleave", leave, true);
  window.addEventListener("drop", drop, true);
  return () => {
    window.removeEventListener("dragenter", over, true);
    window.removeEventListener("dragover", over, true);
    window.removeEventListener("dragleave", leave, true);
    window.removeEventListener("drop", drop, true);
  };
}
