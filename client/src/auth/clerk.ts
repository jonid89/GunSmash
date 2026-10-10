import { Clerk } from "@clerk/clerk-js";

let clerkPromise: Promise<Clerk | undefined> | undefined;

export function loadClerk(): Promise<Clerk | undefined> {
  clerkPromise ??= createClerk();
  return clerkPromise;
}

async function createClerk(): Promise<Clerk | undefined> {
  const key = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim();
  if (!key) {
    return undefined;
  }
  const clerk = new Clerk(key);
  await clerk.load();
  return clerk;
}
