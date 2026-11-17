import { getVolume, isMuted, playLocal, setMuted, setVolume, SFX } from "../audio";

export function startAudioControls(): () => void {
  const slider = document.getElementById("volume");
  const mute = document.getElementById("mute");
  const onUiClick = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }
    const button = target.closest("button");
    if (!(button instanceof HTMLButtonElement) || button.disabled) {
      return;
    }
    if (button.closest("#hotbar") || button.closest("#mobile-hud")) {
      return;
    }
    if (isCloseButton(button)) {
      playLocal(SFX.uiClose);
      return;
    }
    if (button.classList.contains("shop-buy")) {
      playLocal(SFX.buy);
      return;
    }
    if (button.classList.contains("shop-upgrade")) {
      return;
    }
    if (button.classList.contains("quest-claim")) {
      playLocal(SFX.gemsClaimed);
      return;
    }
    playLocal(SFX.uiClick);
  };
  document.addEventListener("click", onUiClick, true);

  if (!(slider instanceof HTMLInputElement) || !(mute instanceof HTMLButtonElement)) {
    return () => {
      document.removeEventListener("click", onUiClick, true);
    };
  }

  slider.value = String(Math.round(getVolume() * 100));
  syncMuteLabel(mute);

  const onSlider = (): void => {
    setVolume(Number(slider.value) / 100);
    if (isMuted() && Number(slider.value) > 0) {
      setMuted(false);
      syncMuteLabel(mute);
    }
  };
  const onMute = (): void => {
    setMuted(!isMuted());
    syncMuteLabel(mute);
  };

  slider.addEventListener("input", onSlider);
  mute.addEventListener("click", onMute);
  return () => {
    document.removeEventListener("click", onUiClick, true);
    slider.removeEventListener("input", onSlider);
    mute.removeEventListener("click", onMute);
  };
}

function isCloseButton(button: HTMLButtonElement): boolean {
  const id = button.id;
  return id.endsWith("-close") || id === "impressum-close";
}

function syncMuteLabel(button: HTMLButtonElement): void {
  button.textContent = isMuted() ? "Unmute" : "Mute";
  button.classList.toggle("muted", isMuted());
}
