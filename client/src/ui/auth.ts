import { MESSAGE } from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import { loadClerk } from "../auth/clerk";

export function startAuth(room: Room): () => void {
  const loginBtn = document.getElementById("login-open");
  const accountBtn = document.getElementById("account-open");
  const looksLogin = document.getElementById("looks-login");
  const looksAccount = document.getElementById("looks-account");

  const onNeedsLogin = (): void => {
    showNeedsLogin(document.getElementById("auth-needed"));
  };
  room.onMessage(MESSAGE.NEEDS_LOGIN, onNeedsLogin);

  const onLogin = (): void => {
    void loadClerk().then((clerk) => {
      clerk?.openSignIn();
    });
  };
  const onAccount = (): void => {
    void loadClerk().then((clerk) => {
      clerk?.openUserProfile();
    });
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
      syncAuthButtons(Boolean(clerk.session));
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
  void sendSessionToken(room);
}

async function sendSessionToken(room: Room): Promise<void> {
  const clerk = await loadClerk();
  const token = await clerk?.session?.getToken();
  if (!token) {
    return;
  }
  room.send(MESSAGE.AUTHENTICATE, { token });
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
