import { Room } from "@colyseus/core";
import type { Client } from "@colyseus/core";
import { MAP_BOUNDS, MAX_PLAYERS, MESSAGE, TICK_MS } from "@zombs/shared";
import { parsePlayerInput } from "../sim/input.js";
import { stepSimulation } from "../sim/tick.js";
import { GameState } from "../state/GameState.js";
import { Player } from "../state/Player.js";
import type { StoredInput } from "../types/inputBuffer.js";

export class GameRoom extends Room<{ state: GameState }> {
  maxClients = MAX_PLAYERS;

  private readonly moveIntents = new Map<string, StoredInput>();
  private readonly spawn = { nextZombieId: 0 };

  onCreate(): void {
    this.setState(new GameState());
    this.setSimulationInterval(() => {
      stepSimulation(this.state, this.moveIntents, this.spawn);
    }, TICK_MS);

    this.onMessage(MESSAGE.INPUT, (client, message: unknown) => {
      if (!this.state.players.has(client.sessionId)) {
        return;
      }
      const input = parsePlayerInput(message);
      if (!input) {
        return;
      }
      this.moveIntents.set(client.sessionId, input);
    });
  }

  onJoin(client: Client): void {
    const index = this.state.players.size;
    const player = new Player();
    player.id = client.sessionId;
    player.x = MAP_BOUNDS.width / 2 + (index % 8) * 48;
    player.y = MAP_BOUNDS.height / 2;
    player.lastProcessedSeq = 0;
    this.state.players.set(client.sessionId, player);
    this.moveIntents.set(client.sessionId, { seq: 0, moveX: 0, moveY: 0 });
  }

  onLeave(client: Client): void {
    this.state.players.delete(client.sessionId);
    this.moveIntents.delete(client.sessionId);
  }
}
