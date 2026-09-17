import { getVolume, isMuted, setMuted, setVolume } from "../audio";

export function startAudioControls(): () => void {
  const slider = document.getElementById("volume");
  const mute = document.getElementById("mute");
  if (!(slider instanceof HTMLInputElement) || !(mute instanceof HTMLButtonElement)) {
    return () => {};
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
    slider.removeEventListener("input", onSlider);
    mute.removeEventListener("click", onMute);
  };
}

function syncMuteLabel(button: HTMLButtonElement): void {
  button.textContent = isMuted() ? "Unmute" : "Mute";
  button.classList.toggle("muted", isMuted());
}
