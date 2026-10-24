import { createClerkClient, type ClerkClient } from "@clerk/backend";

let clerkClient: ClerkClient | undefined;

export function clerkClientFor(): ClerkClient | undefined {
  const secretKey = process.env.CLERK_SECRET_KEY?.trim();
  if (!secretKey) {
    return undefined;
  }
  if (!clerkClient) {
    clerkClient = createClerkClient({ secretKey });
  }
  return clerkClient;
}
