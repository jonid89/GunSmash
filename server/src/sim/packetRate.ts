const WINDOW_MS = 1000;
const MAX_MESSAGES = 30;

export function createPacketLimiter(): {
  allow: (sessionId: string) => boolean;
  forget: (sessionId: string) => void;
} {
  const stamps = new Map<string, number[]>();
  return {
    allow(sessionId: string): boolean {
      const now = Date.now();
      let list = stamps.get(sessionId);
      if (!list) {
        list = [];
        stamps.set(sessionId, list);
      }
      let drop = 0;
      while (drop < list.length && now - (list[drop] ?? 0) >= WINDOW_MS) {
        drop += 1;
      }
      if (drop > 0) {
        list.splice(0, drop);
      }
      if (list.length >= MAX_MESSAGES) {
        return false;
      }
      list.push(now);
      return true;
    },
    forget(sessionId: string): void {
      stamps.delete(sessionId);
    },
  };
}
