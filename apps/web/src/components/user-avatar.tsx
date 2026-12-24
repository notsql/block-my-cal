import { Avatar, AvatarImage } from "@bmc/ui/components/avatar";
import { useMemo } from "react";

import { avatarFor } from "@/lib/avatar";

export const UserAvatar = ({
  size = "default",
  userId,
}: {
  size?: "sm" | "default" | "lg";
  userId: string;
}) => {
  const src = useMemo(() => avatarFor(userId), [userId]);

  // Without keepMounted, the image is only added once a load event has fired.
  return (
    <Avatar size={size}>
      <AvatarImage alt="" keepMounted src={src} />
    </Avatar>
  );
};
