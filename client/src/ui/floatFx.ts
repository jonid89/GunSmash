export function spawnFloatEmoji(origin: HTMLElement, emoji: string): void {
  const rect = origin.getBoundingClientRect();
  const el = document.createElement("span");
  el.className = "float-fx";
  el.textContent = emoji;
  el.style.left = `${rect.left + rect.width / 2}px`;
  el.style.top = `${rect.top}px`;
  document.body.appendChild(el);
  el.addEventListener("animationend", () => {
    el.remove();
  });
}
