import { Clerk } from "@clerk/clerk-js";
import { ui } from "@clerk/ui";
import { addErrorLog, addLog } from "../ui/eventLog";

let clerkPromise: Promise<Clerk | undefined> | undefined;

export function loadClerk(): Promise<Clerk | undefined> {
  clerkPromise ??= createClerk();
  return clerkPromise;
}

async function createClerk(): Promise<Clerk | undefined> {
  const key = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim();
  if (!key) {
    addErrorLog("auth, clerk load fail, missing VITE_CLERK_PUBLISHABLE_KEY");
    return undefined;
  }
  const fapi = clerkFrontendHost(key);
  const proxyUrl = `${window.location.origin}/__clerk`;
  addLog(`auth, clerk load, key: ${key.slice(0, 10)}…, fapi: ${fapi || "unknown"}, proxy: ${proxyUrl}`);
  try {
    const clerk = new Clerk(key, { proxyUrl });
    await clerk.load({
      ui,
      afterSignOutUrl: window.location.href,
      localization: {
        userProfile: {
          deletePage: {
            messageLine1:
              "Deleting your account permanently and irrevocably erases all game data, cosmetics, and Gems. This cannot be undone.",
            messageLine2:
              "If you continue, your progress, unlocked appearances, and remaining Gems will be lost forever.",
          },
        },
      },
    });
    addLog(`auth, clerk ready, signedIn: ${Boolean(clerk.session)}`);
    return clerk;
  } catch (error) {
    clerkPromise = undefined;
    addErrorLog(`auth, clerk load fail, ${formatAuthError(error)}`);
    return undefined;
  }
}

export function formatAuthError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

function clerkFrontendHost(publishableKey: string): string {
  const encoded = publishableKey.replace(/^pk_(live|test)_/, "");
  try {
    return atob(encoded).replace(/\$+$/, "");
  } catch {
    return "";
  }
}
