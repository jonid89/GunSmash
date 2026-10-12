import type { Room } from "@colyseus/sdk";
import {
  MESSAGE,
  PARTY_QUEST_CLAIMED_FIELD,
  QUEST_CLAIMED_FIELD,
  listPartyQuestIds,
  listQuestIds,
  partyQuestDef,
  partyQuestTierAt,
  questDef,
  questTierAt,
  type PartyQuestId,
  type QuestId,
} from "@zombs/shared";
import { getStateCallbacks } from "../net/colyseus";
import { listenFields } from "../net/schemaMaps";
import { localPartyId } from "../net/party";
import { closeOtherDockPanels, syncDockButtons } from "./dock";
import { spawnFloatEmoji } from "./floatFx";

type QuestTab = "personal" | "party";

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
  signupBonusReady?: number;
  questSignupBonus?: number;
  questKillZombies?: number;
  questReachWave?: number;
  questBuildStructures?: number;
  questGatherWood?: number;
  questGatherStone?: number;
  questUpgradeBuildings?: number;
  questPlayTime?: number;
  questKillBosses?: number;
  partyQuestKillZombies?: number;
  partyQuestKillBosses?: number;
  partyQuestUpgradeTowers?: number;
  partyQuestReachWave?: number;
};

type PartyQuestState = {
  id?: string;
  zombiesKilled?: number;
  bossesKilled?: number;
  towersUpgraded?: number;
  maxWaveReached?: number;
};

let questTab: QuestTab = "personal";

export function startQuests(room: Room): () => void {
  const toggle = document.getElementById("quests-toggle");
  const panel = document.getElementById("quests");
  const close = document.getElementById("quests-close");
  const content = document.getElementById("quests-content");
  const tabs = document.getElementById("quest-tabs");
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
    const party = partyState(room);
    const partySize = connectedPartySize(room);
    syncQuestBadge(toggle, player, party, partySize);
    syncPartyTab(tabs, partySize);
    if (partySize < 2 && questTab === "party") {
      questTab = "personal";
    }
    if (!panel.classList.contains("open")) {
      return;
    }
    const key = `${questTab}|${partySize}|${questRenderKey(player)}|${partyRenderKey(player, party)}`;
    if (key === lastKey) {
      return;
    }
    lastKey = key;
    content.replaceChildren();
    if (questTab === "party") {
      renderPartyQuests(content, player, party);
      return;
    }
    for (const id of sortedQuestIds(player)) {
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
  const onTab = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) {
      return;
    }
    const next = target.dataset.questTab;
    if (target.disabled) {
      return;
    }
    if (next !== "personal" && next !== "party") {
      return;
    }
    questTab = next;
    tabs?.querySelectorAll("button").forEach((button) => {
      button.classList.toggle("selected", button === target);
    });
    lastKey = "";
    render();
  };

  const player = room.state.players?.get(room.sessionId);
  const callbacks = getStateCallbacks(room);
  listenFields(
    callbacks,
    player,
    [
      "gems",
      "lifetimeZombiesKilled",
      "lifetimeWoodGathered",
      "lifetimeStoneGathered",
      "lifetimeTowersBuilt",
      "lifetimeTowersUpgraded",
      "lifetimeBossesKilled",
      "maxWaveReached",
      "playTimeSeconds",
      "signupBonusReady",
      "questSignupBonus",
      "questKillZombies",
      "questReachWave",
      "questBuildStructures",
      "questGatherWood",
      "questGatherStone",
      "questUpgradeBuildings",
      "questPlayTime",
      "questKillBosses",
      "partyQuestKillZombies",
      "partyQuestKillBosses",
      "partyQuestUpgradeTowers",
      "partyQuestReachWave",
    ],
    render,
  );
  const players = callbacks(room.state).players;
  players?.onAdd((member: { partyId?: string }) => {
    callbacks(member).listen("partyId", render);
    render();
  });
  players?.onRemove(render);
  const parties = callbacks(room.state).parties;
  parties?.onAdd((party: PartyQuestState) => {
    callbacks(party).onChange(render);
    render();
  });
  parties?.onRemove(render);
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
    const partyQuest = button.dataset.partyQuest;
    if (partyQuest) {
      room.send(MESSAGE.CLAIM_PARTY_QUEST, { quest: partyQuest });
      spawnFloatEmoji(button, "💎");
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
  tabs?.addEventListener("click", onTab);
  content.addEventListener("click", onClaim);
  window.addEventListener("keydown", onKey);

  return () => {
    toggle.removeEventListener("click", onToggle);
    close?.removeEventListener("click", onClose);
    tabs?.removeEventListener("click", onTab);
    content.removeEventListener("click", onClaim);
    window.removeEventListener("keydown", onKey);
  };

  function partyState(current: Room): PartyQuestState | undefined {
    const partyId = localPartyId(current);
    if (!partyId) {
      return undefined;
    }
    return current.state.parties?.get(partyId) as PartyQuestState | undefined;
  }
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

function hasClaimableQuest(
  player: QuestPlayer | undefined,
  party: PartyQuestState | undefined,
  partySize: number,
): boolean {
  const personal = listQuestIds().some((id) => {
    const tier = questTierAt(id, claimedCount(player, id));
    return Boolean(tier && questStat(player, id) >= tier.requirement);
  });
  if (personal) {
    return true;
  }
  if (partySize < 2) {
    return false;
  }
  return listPartyQuestIds().some((id) => {
    const tier = partyQuestTierAt(id, partyClaimedCount(player, id));
    return Boolean(tier && partyQuestStat(party, id) >= tier.requirement);
  });
}

function syncQuestBadge(
  toggle: HTMLElement,
  player: QuestPlayer | undefined,
  party: PartyQuestState | undefined,
  partySize: number,
): void {
  const badge = toggle.querySelector<HTMLElement>(".dock-badge");
  if (!badge) {
    return;
  }
  badge.hidden = !hasClaimableQuest(player, party, partySize);
}

function sortedQuestIds(player: QuestPlayer | undefined): QuestId[] {
  const rest = listQuestIds().filter((id) => id !== "signup_bonus");
  const bonusClaimed = !questTierAt("signup_bonus", claimedCount(player, "signup_bonus"));
  return bonusClaimed ? [...rest, "signup_bonus"] : ["signup_bonus", ...rest];
}

function connectedPartySize(room: Room): number {
  const partyId = localPartyId(room);
  if (!partyId) {
    return 0;
  }
  let count = 0;
  room.state.players?.forEach((member: { id?: string; partyId?: string }) => {
    if ((member.partyId || member.id) === partyId) {
      count += 1;
    }
  });
  return count;
}

function syncPartyTab(tabs: HTMLElement | null, partySize: number): void {
  const partyTab = tabs?.querySelector<HTMLButtonElement>('[data-quest-tab="party"]');
  const personalTab = tabs?.querySelector<HTMLButtonElement>('[data-quest-tab="personal"]');
  if (!partyTab) {
    return;
  }
  const locked = partySize < 2;
  partyTab.disabled = locked;
  partyTab.title = locked ? "Need 2 party members" : "";
  partyTab.classList.toggle("selected", !locked && questTab === "party");
  personalTab?.classList.toggle("selected", locked || questTab === "personal");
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

function partyRenderKey(player: QuestPlayer | undefined, party: PartyQuestState | undefined): string {
  return listPartyQuestIds()
    .map((id) => `${id}:${partyClaimedCount(player, id)}:${partyQuestStat(party, id)}`)
    .join("|");
}

function renderPartyQuests(
  content: HTMLElement,
  player: QuestPlayer | undefined,
  party: PartyQuestState | undefined,
): void {
  for (const id of listPartyQuestIds()) {
    addPartyQuestCard(content, id, player, party);
  }
}

function addPartyQuestCard(
  content: HTMLElement,
  id: PartyQuestId,
  player: QuestPlayer | undefined,
  party: PartyQuestState | undefined,
): void {
  const def = partyQuestDef(id);
  const claimed = partyClaimedCount(player, id);
  const tier = partyQuestTierAt(id, claimed);
  const card = document.createElement("div");
  card.className = "quest-card quest-card-party";
  const title = document.createElement("div");
  title.className = "quest-name";
  title.textContent = `Team · ${def.title}`;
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
  const progress = partyQuestStat(party, id);
  const ready = progress >= tier.requirement;
  if (ready) {
    card.classList.add("quest-card-active");
  }
  for (const line of [
    `${def.description}: ${progress} / ${tier.requirement}`,
    tier.gold > 0 ? `Reward ${tier.gems} gems, ${tier.gold} gold` : `Reward ${tier.gems} gems`,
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
    claim.dataset.partyQuest = id;
    claim.textContent = "Claim";
    card.append(claim);
  }
  content.appendChild(card);
}

function partyClaimedCount(player: QuestPlayer | undefined, id: PartyQuestId): number {
  return player?.[PARTY_QUEST_CLAIMED_FIELD[id]] ?? 0;
}

function partyQuestStat(party: PartyQuestState | undefined, id: PartyQuestId): number {
  const stat = partyQuestDef(id).stat;
  return party?.[stat] ?? 0;
}