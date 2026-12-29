import { onDemand } from "@/components/form/on-demand";

export const inviteGuestFormCode = onDemand(async () => {
  const { InviteGuestForm } = await import("./invite-guest-form");

  return InviteGuestForm;
});
