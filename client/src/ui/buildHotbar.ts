import { BuildingType } from "@zombs/shared";
import { selectBuildingType } from "./hud";

export type SelectedBuilding = (typeof BuildingType)[keyof typeof BuildingType];

type SelectionListener = (type: SelectedBuilding) => void;

const listeners = new Set<SelectionListener>();
let selectedType: SelectedBuilding = BuildingType.WALL;

export function getSelectedBuilding(): SelectedBuilding {
  return selectedType;
}

export function setSelectedBuilding(type: SelectedBuilding): void {
  selectedType = type;
  selectBuildingType(type);
  for (const listener of listeners) {
    listener(type);
  }
}

export function onBuildingSelected(listener: SelectionListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function startBuildHotbar(): () => void {
  const hotbar = document.getElementById("hotbar");
  if (!hotbar) {
    return () => {};
  }
  setSelectedBuilding(selectedType);

  const onClick = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) {
      return;
    }
    const build = target.dataset.build;
    if (build === BuildingType.STASH) {
      setSelectedBuilding(BuildingType.STASH);
    } else if (build === BuildingType.WALL) {
      setSelectedBuilding(BuildingType.WALL);
    } else if (build === BuildingType.TOWER) {
      setSelectedBuilding(BuildingType.TOWER);
    }
  };

  hotbar.addEventListener("click", onClick);
  return () => {
    hotbar.removeEventListener("click", onClick);
  };
}
