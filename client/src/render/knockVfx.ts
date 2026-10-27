import { Container, Graphics } from "pixi.js";

export const KNOCK_DIST = 40;
export const KNOCK_MS = 120;
const DUST_MS = 280;

/** Same dust burst used when a hammer knocks a zombie. */
export function spawnKnockDust(fx: Container, x: number, y: number, nx: number, ny: number): void {
  for (let i = 0; i < 3; i += 1) {
    const dot = new Graphics();
    const size = 4.5 + i * 2;
    const spread = (i - 1) * 10;
    const px = x - nx * 10 + ny * spread;
    const py = y - ny * 10 - nx * spread;
    dot.circle(0, 0, size).fill({ color: 0xc4b5a0, alpha: 0.75 });
    dot.position.set(px, py);
    fx.addChild(dot);
    const started = performance.now();
    const driftX = nx * (24 + i * 10);
    const driftY = ny * (24 + i * 10);
    const tick = (): void => {
      if (dot.destroyed) {
        return;
      }
      const t = Math.min(1, (performance.now() - started) / DUST_MS);
      dot.alpha = 0.75 * (1 - t);
      dot.position.set(px + driftX * t, py + driftY * t);
      if (t < 1) {
        window.requestAnimationFrame(tick);
        return;
      }
      dot.destroy();
    };
    tick();
  }
}
