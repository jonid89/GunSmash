import type { Room } from "@colyseus/sdk";
import {
  MESSAGE,
  QUEST_CLAIMED_FIELD,
  listQuestIds,
  questDef,
  questTierAt,
  type QuestId,
} from "@zombs/shared";
import { getStateCallbacks } from "../net/colyseus";
import { closeOtherDockPanels, syncDockButtons } from "./dock";
import { spawnFloatEmoji } from "./floatFx";

type QuestPlayer = {
  gems?: number;
  lifetimeZombiesKilled?: number;
  lifetimeWoodGathered?: number;
  lifetimeStoneGathered?: number;
  lifetimeTowersBuilt?: number;
  lifetimeTowersUpgraded?: number;
  lifetimeBossesKilled?: number;
  maxWaveReached?: number;
  playTimeSeconds?: number;
  questKillZombies?: number;
  questReachWave?: number;
  questBuildStructures?: number;
  questGatherWood?: number;
  questGatherStone?: number;
  questUpgradeBuildings?: number;
  questPlayTime?: number;
  questKillBosses?: number;
};

export function startQuests(room: Room): () => void {
  const toggle = document.getElementById("quests-toggle");
  const panel = document.getElementById("quests");
  const close = document.getElementById("quests-close");
  const content = document.getElementById("quests-content");
  if (
    !(toggle instanceof HTMLButtonElement) ||
    !(panel instanceof HTMLElement) ||
    !(content instanceof HTMLElement)
  ) {
    return () => {};
  }

  let lastKey = "";

  const render = (): void => {
    const player = room.state.players?.get(room.sessionId) as QuestPlayer | undefined;
    syncQuestBadge(toggle, player);
    if (!panel.classList.contains("open")) {
      return;
    }
    const key = questRenderKey(player);
    if (key === lastKey) {
      return;
    }
    lastKey = key;
    content.replaceChildren();
    for (const id of listQuestIds()) {
      addQuestCard(content, id, player);
    }
  };

  const setOpen = (next: boolean): void => {
    if (next) {
      closeOtherDockPanels("quests");
    }
    panel.classList.toggle("open", next);
    toggle.setAttribute("aria-expanded", String(next));
    syncDockButtons();
    if (next) {
      lastKey = "";
      render();
    }
  };

  const onToggle = (): void => {
    setOpen(!panel.classList.contains("open"));
  };
  const onClose = (): void => {
    setOpen(false);
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.code === "Escape" && panel.classList.contains("open")) {
      setOpen(false);
    }
  };

  const player = room.state.players?.get(room.sessionId);
  const callbacks = getStateCallbacks(room);
  if (player) {
    callbacks(player).onChange(render);
  }
  render();

  const onClaim = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }
    const button = target.closest(".quest-claim");
    if (!(button instanceof HTMLButtonElement) || button.disabled) {
      return;
    }
    const quest = button.dataset.quest;
    if (!quest) {
      return;
    }
    room.send(MESSAGE.CLAIM_QUEST, { quest });
    spawnFloatEmoji(button, "💎");
  };

  toggle.addEventListener("click", onToggle);
  close?.addEventListener("click", onClose);
  content.addEventListener("click", onClaim);
  window.addEventListener("keydown", onKey);

  return () => {
    toggle.removeEventListener("click", onToggle);
    close?.removeEventListener("click", onClose);
    content.removeEventListener("click", onClaim);
    window.removeEventListener("keydown", onKey);
  };
}

function questRenderKey(player: QuestPlayer | undefined): string {
  if (!player) {
    return "";
  }
  return listQuestIds()
    .map((id) => `${id}:${claimedCount(player, id)}:${questStat(player, id)}`)
    .join("|");
}

function addQuestCard(content: HTMLElement, id: QuestId, player: QuestPlayer | undefined): void {
  const def = questDef(id);
  const claimed = claimedCount(player, id);
  const tier = questTierAt(id, claimed);
  const card = document.createElement("div");
  card.className = "quest-card";
  const title = document.createElement("div");
  title.className = "quest-name";
  title.textContent = def.title;
  const stats = document.createElement("div");
  stats.className = "quest-stats";
  if (!tier) {
    const row = document.createElement("div");
    row.textContent = "All tiers claimed.";
    stats.appendChild(row);
    card.append(title, stats);
    content.appendChild(card);
    return;
  }
  const progress = questStat(player, id);
  const ready = progress >= tier.requirement;
  for (const line of [
    `${def.description}: ${formatQuestValue(progress, def)} / ${formatQuestValue(tier.requirement, def)}`,
    `Reward ${tier.gems} gems`,
    `Tier ${claimed + 1} of ${def.tiers.length}`,
  ]) {
    const row = document.createElement("div");
    row.textContent = line;
    stats.appendChild(row);
  }
  card.append(title, stats);
  if (ready) {
    const claim = document.createElement("button");
    claim.type = "button";
    claim.className = "quest-claim";
    claim.dataset.quest = id;
    claim.textContent = "Claim";
    card.append(claim);
  }
  content.appendChild(card);
}

function claimedCount(player: QuestPlayer | undefined, id: QuestId): number {
  return player?.[QUEST_CLAIMED_FIELD[id]] ?? 0;
}

function hasClaimableQuest(player: QuestPlayer | undefined): boolean {
  return listQuestIds().some((id) => {
    const tier = questTierAt(id, claimedCount(player, id));
    return Boolean(tier && questStat(player, id) >= tier.requirement);
  });
}

function syncQuestBadge(toggle: HTMLElement, player: QuestPlayer | undefined): void {
  const badge = toggle.querySelector<HTMLElement>(".dock-badge");
  if (!badge) {
    return;
  }
  badge.hidden = !hasClaimableQuest(player);
}

function questStat(player: QuestPlayer | undefined, id: QuestId): number {
  const stat = questDef(id).stat;
  return player?.[stat] ?? 0;
}

function formatQuestValue(value: number, def: ReturnType<typeof questDef>): string {
  if ("format" in def && def.format === "duration") {
    const seconds = Math.max(0, Math.floor(value));
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    if (minutes <= 0) {
      return `${rest}s`;
    }
    return `${minutes}m ${rest.toString().padStart(2, "0")}s`;
  }
  return String(value);
}
