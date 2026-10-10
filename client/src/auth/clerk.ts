import type { Clerk } from "@clerk/clerk-js";
import { addErrorLog, addLog } from "../ui/eventLog";

const CLERK_JS_VERSION = "6.38.1";
const CLERK_UI_VERSION = "1";

type ClerkWithUiLoad = Clerk & {
  load: (options?: Record<string, unknown>) => Promise<void>;
};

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
  addLog(`auth, clerk load, key: ${key.slice(0, 10)}…`);
  try {
    const host = clerkFrontendHost(key);
    if (!host) {
      throw new Error("could not parse Clerk frontend host from publishable key");
    }
    const npm = `https://${host}/npm`;
    addLog(`auth, clerk scripts, host: ${host}`);
    await Promise.all([
      injectScript(`${npm}/@clerk/ui@${CLERK_UI_VERSION}/dist/ui.browser.js`),
      injectScript(`${npm}/@clerk/clerk-js@${CLERK_JS_VERSION}/dist/clerk.browser.js`, {
        "data-clerk-publishable-key": key,
      }),
    ]);
    const clerk = windowClerk();
    const clerkUICtor = windowClerkUiCtor();
    if (!clerk) {
      throw new Error("clerk.browser.js loaded but window.Clerk is missing");
    }
    if (!clerkUICtor) {
      throw new Error("ui.browser.js loaded but window.__internal_ClerkUICtor is missing");
    }
    await clerk.load({
      clerkUICtor,
      afterSignInUrl: window.location.href,
      afterSignUpUrl: window.location.href,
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

function injectScript(src: string, attrs?: Record<string, string>): Promise<void> {
  const existing = document.querySelector(`script[src="${src}"]`);
  if (existing) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    if (attrs) {
      for (const [name, value] of Object.entries(attrs)) {
        script.setAttribute(name, value);
      }
    }
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener(
      "error",
      () => {
        script.remove();
        reject(new Error(`failed to load ${src}`));
      },
      { once: true },
    );
    document.head.appendChild(script);
  });
}

function windowClerk(): ClerkWithUiLoad | undefined {
  return (window as unknown as { Clerk?: ClerkWithUiLoad }).Clerk;
}

function windowClerkUiCtor(): unknown {
  return (window as unknown as { __internal_ClerkUICtor?: unknown }).__internal_ClerkUICtor;
}
