import { MESSAGE, TICK_MS, type PlayerInput } from "@zombs/shared";
import type { Room } from "@colyseus/sdk";

const pressed = new Set<string>();

export function startInputDispatch(room: Room): () => void {
  const onKeyDown = (event: KeyboardEvent) => {
    pressed.add(event.code);
  };
  const onKeyUp = (event: KeyboardEvent) => {
    pressed.delete(event.code);
  };
  const onBlur = () => {
    pressed.clear();
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);

  let seq = 0;
  const timer = window.setInterval(() => {
    seq += 1;
    const { moveX, moveY } = sampleMove();
    const input: PlayerInput = {
      seq,
      moveX,
      moveY,
      aimX: 0,
      aimY: 0,
      bits: 0,
    };
    room.send(MESSAGE.INPUT, input);
  }, TICK_MS);

  return () => {
    window.clearInterval(timer);
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", onBlur);
    pressed.clear();
  };
}

function sampleMove(): { moveX: number; moveY: number } {
  let moveX = 0;
  let moveY = 0;
  if (pressed.has("KeyA")) {
    moveX -= 1;
  }
  if (pressed.has("KeyD")) {
    moveX += 1;
  }
  if (pressed.has("KeyW")) {
    moveY -= 1;
  }
  if (pressed.has("KeyS")) {
    moveY += 1;
  }

  const length = Math.hypot(moveX, moveY);
  if (length > 1) {
    return { moveX: moveX / length, moveY: moveY / length };
  }
  return { moveX, moveY };
}
