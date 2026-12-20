const DOCK_PANELS = [] as const;
const DOCK_TOGGLES = [] as const;

export function closeOtherDockPanels(exceptId: string): void {
  for (const id of DOCK_PANELS) {
    if (id !== exceptId) {
      document.getElementById(id)?.classList.remove("open");
    }
  }
}

export function syncDockButtons(): void {
  const anyOpen = DOCK_PANELS.some((id) => document.getElementById(id)?.classList.contains("open"));
  document.getElementById("dock-stack")?.classList.toggle("shifted", anyOpen);
  for (const id of DOCK_TOGGLES) {
    document.getElementById(id)?.classList.toggle("open", anyOpen);
  }
}
