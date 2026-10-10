import { MESSAGE } from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import { formatAuthError, loadClerk } from "../auth/clerk";
import { addErrorLog, addLog } from "./eventLog";

export function startAuth(room: Room): () => void {
  const loginBtn = document.getElementById("login-open");
  const accountBtn = document.getElementById("account-open");
  const looksLogin = document.getElementById("looks-login");
  const looksAccount = document.getElementById("looks-account");

  const onNeedsLogin = (): void => {
    addLog("auth, needs login");
    showNeedsLogin(document.getElementById("auth-needed"));
  };
  room.onMessage(MESSAGE.NEEDS_LOGIN, onNeedsLogin);

  const onLogin = (): void => {
    addLog("auth, click sign in");
    void openClerkUi("signIn");
  };
  const onAccount = (): void => {
    addLog("auth, click manage account");
    void openClerkUi("profile");
  };

  loginBtn?.addEventListener("click", onLogin);
  looksLogin?.addEventListener("click", onLogin);
  accountBtn?.addEventListener("click", onAccount);
  looksAccount?.addEventListener("click", onAccount);

  let unsubscribe: (() => void) | undefined;
  void loadClerk().then((clerk) => {
    if (!clerk) {
      syncAuthButtons(false);
      return;
    }
    unsubscribe = clerk.addListener(() => {
      const signedIn = Boolean(clerk.session);
      addLog(`auth, session, signedIn: ${signedIn}`);
      syncAuthButtons(signedIn);
      void sendSessionToken(room);
    });
    syncAuthButtons(Boolean(clerk.session));
    void sendSessionToken(room);
  });

  return () => {
    unsubscribe?.();
    loginBtn?.removeEventListener("click", onLogin);
    looksLogin?.removeEventListener("click", onLogin);
    accountBtn?.removeEventListener("click", onAccount);
    looksAccount?.removeEventListener("click", onAccount);
  };
}

export function refreshAuth(room: Room): void {
  addLog("auth, refresh token");
  void sendSessionToken(room);
}

async function openClerkUi(kind: "signIn" | "profile"): Promise<void> {
  try {
    const clerk = await loadClerk();
    if (!clerk) {
      addErrorLog("auth, open fail, clerk not loaded");
      return;
    }
    if (kind === "signIn") {
      clerk.openSignIn();
      addLog("auth, opened sign in");
      return;
    }
    const profileOptions = {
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
    };
    clerk.openUserProfile(profileOptions as never);
    addLog("auth, opened user profile");
  } catch (error) {
    addErrorLog(`auth, open fail, ${formatAuthError(error)}`);
  }
}

async function sendSessionToken(room: Room): Promise<void> {
  try {
    const clerk = await loadClerk();
    const token = await clerk?.session?.getToken();
    if (!token) {
      addLog("auth, send unauthenticate");
      room.send(MESSAGE.AUTHENTICATE, { token: "" });
      return;
    }
    addLog("auth, send authenticate");
    room.send(MESSAGE.AUTHENTICATE, { token });
  } catch (error) {
    addErrorLog(`auth, token fail, ${formatAuthError(error)}`);
  }
}

function syncAuthButtons(signedIn: boolean): void {
  setHidden("login-open", signedIn);
  setHidden("looks-login", signedIn);
  setHidden("account-open", !signedIn);
  setHidden("looks-account", !signedIn);
}

function setHidden(id: string, hidden: boolean): void {
  const el = document.getElementById(id);
  if (el instanceof HTMLButtonElement) {
    el.hidden = hidden;
  }
}

export function showNeedsLoginNear(anchor: HTMLElement): void {
  showNeedsLogin(document.getElementById("auth-needed"), anchor);
}

export function hideNeedsLogin(): void {
  const needed = document.getElementById("auth-needed");
  if (!(needed instanceof HTMLElement)) {
    return;
  }
  needed.hidden = true;
  window.clearTimeout(Number(needed.dataset.timer ?? "0"));
}

function showNeedsLogin(needed: HTMLElement | null, anchor?: HTMLElement): void {
  if (!(needed instanceof HTMLElement)) {
    return;
  }
  const target = anchor ?? lastNeedsLoginAnchor;
  lastNeedsLoginAnchor = target;
  needed.hidden = false;
  if (target) {
    const rect = target.getBoundingClientRect();
    needed.style.left = `${rect.left + rect.width / 2}px`;
    needed.style.top = `${rect.bottom + 6}px`;
  }
  window.clearTimeout(Number(needed.dataset.timer ?? "0"));
  const timer = window.setTimeout(() => {
    needed.hidden = true;
  }, 2200);
  needed.dataset.timer = String(timer);
}

let lastNeedsLoginAnchor: HTMLElement | undefined;
