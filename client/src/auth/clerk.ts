import { Clerk } from "@clerk/clerk-js";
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
  addLog(`auth, clerk load, key: ${key.slice(0, 10)}…`);
  try {
    const clerk = new Clerk(key);
    await clerk.load();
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
