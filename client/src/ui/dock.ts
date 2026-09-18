export function syncDockButtons(): void {
  const anyOpen =
    document.getElementById("library")?.classList.contains("open") ||
    document.getElementById("shop")?.classList.contains("open");
  document.getElementById("library-toggle")?.classList.toggle("open", Boolean(anyOpen));
  document.getElementById("shop-toggle")?.classList.toggle("open", Boolean(anyOpen));
}
