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
  addLog(`auth, clerk load, key: ${key.slice(0, 10)}…, fapi: ${fapi || "unknown"}`);
  try {
    const ClerkUI = await loadClerkUiConstructor(fapi);
    const clerk = new Clerk(key);
    const appUrl = `${window.location.origin}${window.location.pathname}${window.location.search}`;
    await clerk.load({
      ui: { ClerkUI: ClerkUI as never },
      signInUrl: appUrl,
      signUpUrl: appUrl,
      afterSignOutUrl: appUrl,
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
    await finishOAuthCallback(clerk, appUrl);
    addLog(`auth, clerk ready, signedIn: ${Boolean(clerk.session)}`);
    return clerk;
  } catch (error) {
    clerkPromise = undefined;
    addErrorLog(`auth, clerk load fail, ${formatAuthError(error)}`);
    return undefined;
  }
}

export function formatAuthError(error: unknown): string {
  if (typeof error === "object" && error !== null) {
    const record = error as {
      message?: unknown;
      longMessage?: unknown;
      code?: unknown;
      errors?: unknown;
    };
    if (Array.isArray(record.errors) && record.errors.length > 0) {
      return record.errors.map((item) => formatAuthError(item)).join("; ");
    }
    const parts = [record.code, record.message, record.longMessage]
      .filter((part) => typeof part === "string" && part.trim())
      .map((part) => String(part));
    if (parts.length > 0) {
      return parts.join(" — ");
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

let lastClerkErrorKey = "";

export function logClerkResourceErrors(clerk: Clerk): void {
  const client = clerk.client;
  const messages = [
    ...clerkErrorMessages("signIn", client?.signIn),
    ...clerkErrorMessages("signUp", client?.signUp),
  ];
  const key = messages.join(" | ");
  if (!key || key === lastClerkErrorKey) {
    return;
  }
  lastClerkErrorKey = key;
  for (const message of messages) {
    addErrorLog(`auth, clerk, ${message}`);
  }
}

function clerkErrorMessages(label: string, resource: unknown): string[] {
  if (!resource || typeof resource !== "object") {
    return [];
  }
  const found: string[] = [];
  const visit = (value: unknown, path: string): void => {
    if (!value || typeof value !== "object") {
      return;
    }
    const record = value as { error?: unknown; errors?: unknown };
    if (record.error) {
      found.push(`${path}: ${formatAuthError(record.error)}`);
    }
    if (Array.isArray(record.errors)) {
      for (const item of record.errors) {
        found.push(`${path}: ${formatAuthError(item)}`);
      }
    }
    if (path.split(".").length > 6) {
      return;
    }
    for (const [key, child] of Object.entries(record)) {
      if (key === "error" || key === "errors") {
        continue;
      }
      if (child && typeof child === "object") {
        visit(child, `${path}.${key}`);
      }
    }
  };
  visit(resource, label);
  return [...new Set(found)];
}

async function finishOAuthCallback(clerk: Clerk, appUrl: string): Promise<void> {
  if (!window.location.hash.includes("sso-callback")) {
    return;
  }
  addLog(`auth, oauth callback, ${window.location.href}`);
  try {
    await clerk.handleRedirectCallback({
      signInForceRedirectUrl: appUrl,
      signUpForceRedirectUrl: appUrl,
    });
    window.history.replaceState(null, "", appUrl);
    addLog(`auth, oauth callback ok, signedIn: ${Boolean(clerk.session)}`);
  } catch (error) {
    addErrorLog(`auth, oauth callback fail, ${formatAuthError(error)}`);
  }
}

export function clerkModalOptions(): { routing: "hash"; signInUrl: string; signUpUrl: string } {
  const appUrl = `${window.location.origin}${window.location.pathname}${window.location.search}`;
  return {
    routing: "hash",
    signInUrl: appUrl,
    signUpUrl: appUrl,
  };
}

async function loadClerkUiConstructor(fapiHost: string): Promise<unknown> {
  if (window.__internal_ClerkUICtor) {
    return window.__internal_ClerkUICtor;
  }
  if (!fapiHost) {
    throw new Error("Clerk UI load fail, could not decode Frontend API host from publishable key");
  }
  const src = `https://${fapiHost}/npm/@clerk/ui@1/dist/ui.browser.js`;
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
