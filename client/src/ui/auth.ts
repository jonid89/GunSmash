import { MESSAGE } from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import { getStateCallbacks } from "../net/colyseus";

const TOKEN_KEY = "zombs.authToken";
const AUTH_MESSAGE = "zombs-auth";

type AuthPlayer = {
  isAuthenticated?: boolean;
};

export function startAuth(room: Room): () => void {
  const openBtn = document.getElementById("login-open");
  const modal = document.getElementById("auth-modal");
  const googleBtn = document.getElementById("auth-google");
  const emailForm = document.getElementById("auth-email-form");
  const emailInput = document.getElementById("auth-email");
  const cancelBtn = document.getElementById("auth-cancel");
  const needed = document.getElementById("auth-needed");

  restoreAuth(room);

  const onNeedsLogin = (): void => {
    showNeedsLogin(needed);
  };
  room.onMessage(MESSAGE.NEEDS_LOGIN, onNeedsLogin);

  const syncButton = (): void => {
    if (!(openBtn instanceof HTMLButtonElement)) {
      return;
    }
    const player = room.state.players?.get(room.sessionId) as AuthPlayer | undefined;
    const loggedIn = Boolean(player?.isAuthenticated);
    openBtn.textContent = loggedIn ? "Logged In" : "Sign Up / Log In";
    openBtn.disabled = loggedIn;
  };

  const setModalOpen = (open: boolean): void => {
    if (!(modal instanceof HTMLElement)) {
      return;
    }
    modal.hidden = !open;
    modal.classList.toggle("open", open);
  };

  const onOpen = (): void => {
    const player = room.state.players?.get(room.sessionId) as AuthPlayer | undefined;
    if (player?.isAuthenticated) {
      return;
    }
    setModalOpen(true);
  };
  const onCancel = (): void => {
    setModalOpen(false);
  };
  const onGoogle = (): void => {
    void loginWithPopup(room).then((ok) => {
      if (ok) {
        setModalOpen(false);
      }
    });
  };
  const onEmail = (event: Event): void => {
    event.preventDefault();
    const email = emailInput instanceof HTMLInputElement ? emailInput.value.trim() : "";
    if (!email) {
      return;
    }
    completeAuth(room, `mock.email.${email}`);
    setModalOpen(false);
  };
  const onBackdrop = (event: Event): void => {
    if (event.target === modal) {
      setModalOpen(false);
    }
  };

  const player = room.state.players?.get(room.sessionId);
  const callbacks = getStateCallbacks(room);
  if (player) {
    callbacks(player).onChange(syncButton);
  }
  syncButton();

  openBtn?.addEventListener("click", onOpen);
  googleBtn?.addEventListener("click", onGoogle);
  emailForm?.addEventListener("submit", onEmail);
  cancelBtn?.addEventListener("click", onCancel);
  modal?.addEventListener("click", onBackdrop);

  return () => {
    openBtn?.removeEventListener("click", onOpen);
    googleBtn?.removeEventListener("click", onGoogle);
    emailForm?.removeEventListener("submit", onEmail);
    cancelBtn?.removeEventListener("click", onCancel);
    modal?.removeEventListener("click", onBackdrop);
  };
}

export function refreshAuth(room: Room): void {
  restoreAuth(room);
}

function restoreAuth(room: Room): void {
  const token = window.localStorage.getItem(TOKEN_KEY);
  if (!token) {
    return;
  }
  room.send(MESSAGE.AUTHENTICATE, { token });
}

function completeAuth(room: Room, token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
  room.send(MESSAGE.AUTHENTICATE, { token });
}

function loginWithPopup(room: Room): Promise<boolean> {
  const popup = window.open("", "zombs-auth", "popup=yes,width=420,height=540");
  if (!popup) {
    completeAuth(room, `mock.google.${room.sessionId}`);
    return Promise.resolve(true);
  }
  popup.document.write(`<!doctype html>
<html><head><title>Log in</title>
<style>
  body { font: 16px/1.4 system-ui, sans-serif; background: #18181b; color: #f4f4f5; margin: 0; padding: 28px; }
  h1 { font-size: 1.15rem; margin: 0 0 12px; }
  p { color: #a1a1aa; }
  button { width: 100%; margin-top: 18px; padding: 10px 12px; border: 0; border-radius: 8px; background: #2563eb; color: #fff; font: inherit; cursor: pointer; }
</style></head>
<body>
  <h1>Continue with Google</h1>
  <p>Mock sign-in. This popup does not leave the game session.</p>
  <button id="ok" type="button">Sign in</button>
  <script>
    document.getElementById("ok").onclick = function () {
      window.opener.postMessage({ type: "${AUTH_MESSAGE}", token: "mock.google." + Date.now() }, "*");
      window.close();
    };
  </script>
</body></html>`);
  popup.document.close();

  return new Promise((resolve) => {
    const onMessage = (event: MessageEvent): void => {
      const data = event.data as { type?: string; token?: string } | undefined;
      if (!data || data.type !== AUTH_MESSAGE || typeof data.token !== "string") {
        return;
      }
      window.removeEventListener("message", onMessage);
      window.clearInterval(closedCheck);
      completeAuth(room, data.token);
      resolve(true);
    };
    const closedCheck = window.setInterval(() => {
      if (popup.closed) {
        window.removeEventListener("message", onMessage);
        window.clearInterval(closedCheck);
        resolve(false);
      }
    }, 300);
    window.addEventListener("message", onMessage);
  });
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
