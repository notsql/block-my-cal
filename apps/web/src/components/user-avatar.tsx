import { Avatar, AvatarFallback, AvatarImage } from "@bmc/ui/components/avatar";
import { useEffect, useMemo, useState } from "react";

import { loadAvatar, loadedAvatar } from "./load-avatar";

export const UserAvatar = ({
  size = "default",
  userId,
}: {
  size?: "sm" | "default" | "lg";
  userId: string;
}) => {
  const [avatarFor, setAvatarFor] = useState(loadedAvatar);
  const src = useMemo(() => avatarFor?.(userId), [avatarFor, userId]);

  useEffect(() => {
    if (avatarFor !== undefined) {
      return;
    }

    const showFace = async () => {
      const arrived = await loadAvatar();
      // In a function, because React would call a bare one to get the state.
      setAvatarFor(() => arrived);
    };

    showFace();
  }, [avatarFor]);

  // Without keepMounted, the image is only added once a load event has fired.
  return (
    <Avatar size={size}>
      {src === undefined ? (
        <AvatarFallback />
      ) : (
        <AvatarImage alt="" keepMounted src={src} />
      )}
    </Avatar>
  );
};
