import { Clerk } from "@clerk/clerk-js";
import { addErrorLog, addLog } from "../ui/eventLog";

declare global {
  interface Window {
    __internal_ClerkUICtor?: unknown;
  }
}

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
    const ClerkUI = await loadClerkUiConstructor(proxyUrl);
    const clerk = new Clerk(key, { proxyUrl });
    await clerk.load({
      ui: { ClerkUI: ClerkUI as never },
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

async function loadClerkUiConstructor(proxyUrl: string): Promise<unknown> {
  if (window.__internal_ClerkUICtor) {
    return window.__internal_ClerkUICtor;
  }
  const src = `${proxyUrl}/npm/@clerk/ui@1/dist/ui.browser.js`;
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener(
      "error",
      () => {
        script.remove();
        reject(new Error(`Failed to load Clerk UI from ${src}`));
      },
      { once: true },
    );
    document.head.appendChild(script);
  });
  if (!window.__internal_ClerkUICtor) {
    throw new Error("Clerk UI script loaded without __internal_ClerkUICtor");
  }
  return window.__internal_ClerkUICtor;
}

function clerkFrontendHost(publishableKey: string): string {
  const encoded = publishableKey.replace(/^pk_(live|test)_/, "");
  try {
    return atob(encoded).replace(/\$+$/, "");
  } catch {
    return "";
  }
}
