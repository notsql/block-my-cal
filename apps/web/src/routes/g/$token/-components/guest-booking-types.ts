import type { AppRouterClient } from "@bmc/api/router";

export type GuestBooking = Awaited<
  ReturnType<AppRouterClient["guestBooking"]["getMine"]>
>;

export type GuestMeeting = NonNullable<GuestBooking["meeting"]>;
