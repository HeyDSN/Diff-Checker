<script lang="ts" module>
  // Stroke icons (24x24 grid, 1.75 stroke), drawn inline so nothing is loaded from the network.
  const PATHS = {
    split: "M4 5h16v14H4z M12 5v14",
    unified: "M4 5h16v14H4z M4 12h16",
    swap: "M7 4 3 8l4 4 M3 8h14 M17 20l4-4-4-4 M21 16H7",
    copy: "M9 9h11v11H9z M5 15H4V4h11v1",
    save: "M12 4v11 M7 10l5 5 5-5 M5 20h14",
    trash: "M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13",
    folder: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
    up: "M6 15l6-6 6 6",
    down: "M6 9l6 6 6-6",
    sun: "M12 3v2 M12 19v2 M3 12h2 M19 12h2 M5.6 5.6 7 7 M17 17l1.4 1.4 M5.6 18.4 7 17 M17 7l1.4-1.4 M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
    moon: "M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z",
    monitor: "M3 5h18v11H3z M8 20h8 M12 16v4",
    shield: "M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z M9 12l2 2 4-4",
    check: "M5 12l5 5 9-10",
    wand: "M5 19 15 9 M14 4v2 M19 9h2 M18 5l-1.5 1.5 M12 4l.5 1.5 M20 12l-1.5-.5",
    file: "M14 3H6v18h12V7z M14 3v4h4",
    x: "M6 6l12 12 M18 6 6 18",
    alert: "M12 4 2.5 20h19z M12 10v4 M12 17h.01",
    minus: "M5 12h14",
    plus: "M12 5v14 M5 12h14",
    sliders: "M4 7h10 M18 7h2 M16 5v4 M4 17h4 M12 17h8 M10 15v4",
    filter: "M4 5h16l-6 7.5V19l-4 1v-7.5z",
    github: "M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4 M9 18c-4.51 2-5-2-7-2",
  } as const;
  export type IconName = keyof typeof PATHS;
</script>

<script lang="ts">
  let { name, size = 16, class: cls = "" }: { name: IconName; size?: number; class?: string } = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.75"
  stroke-linecap="round"
  stroke-linejoin="round"
  class={cls}
  aria-hidden="true"
>
  <path d={PATHS[name]} />
</svg>
