import type { Room } from "@colyseus/sdk";
import { GAME_CONFIG } from "@nomadfort/shared";
import type { Ticker } from "pixi.js";

const PING_MS = 2000;
let lastPingMs: number = GAME_CONFIG.WORLD.TICK_MS;

export function startDebugOverlay(
  room: Room,
  ticker: Ticker,
  getLocalPos: () => { x: number; y: number } | undefined,
): () => void {
  const fpsEl = document.getElementById("debug-fps");
  const xyEl = document.getElementById("debug-xy");
  const pingEl = document.getElementById("debug-ping");

  const onTick = (): void => {
    const fps = ticker.deltaMS > 0 ? 1000 / ticker.deltaMS : 0;
    if (fpsEl) {
      fpsEl.textContent = fps.toFixed(0);
    }
    const pos = getLocalPos();
    if (xyEl) {
      xyEl.textContent = pos
        ? `${pos.x.toFixed(0)}, ${pos.y.toFixed(0)}`
        : "—";
    }
  };
  ticker.add(onTick);

  const ping = (): void => {
    room.ping((ms: number) => {
      lastPingMs = ms;
      if (pingEl) {
        pingEl.textContent = `${ms} ms`;
      }
    });
  };
  ping();
  const pingTimer = window.setInterval(ping, PING_MS);

  return () => {
    ticker.remove(onTick);
    window.clearInterval(pingTimer);
  };
}

export function lastRoomPingMs(): number {
  return lastPingMs;
}
