import type { Session } from "@bmc/auth";
import type { Database } from "@bmc/db";

// The Workers Rate Limiting binding's shape, so tests can pass a stub.
export interface RateLimiter {
  limit: (options: { key: string }) => Promise<{ success: boolean }>;
}

export interface Context {
  // The caller's IP as Cloudflare saw it; null outside Cloudflare.
  clientIp: string | null;
  db: Database;
  // Limit on the procedures that email an address the caller typed in, per signed-in user.
  inviteLimits: { byUser: RateLimiter };
  // The Microsoft app organisers grant access to; public, unlike its secret.
  microsoftClientId: string;
  session: Session | null;
  // Limit on listing a public event's free times, the most expensive unauthenticated read.
  slotLimits: { byIp: RateLimiter };
  // Limits on the open booking link and its verification codes, the only unauthenticated writes.
  submitLimits: { byEmail: RateLimiter; byIp: RateLimiter };
  // The web app's origin, for links in emails.
  webUrl: string;
}
