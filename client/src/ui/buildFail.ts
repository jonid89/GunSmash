let active: HTMLElement | undefined;

/** One red float at a time — extra fails while a toast is up are ignored. */
export function showBuildFail(text: string): void {
  if (active || !text) {
    return;
  }
  const el = document.createElement("div");
  el.className = "build-fail-toast";
  el.textContent = text;
  document.body.appendChild(el);
  active = el;
  el.addEventListener("animationend", () => {
    el.remove();
    if (active === el) {
      active = undefined;
    }
  });
}
