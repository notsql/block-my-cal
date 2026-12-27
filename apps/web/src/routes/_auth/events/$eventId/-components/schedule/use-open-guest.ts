import { useNavigate } from "@tanstack/react-router";
import type { MouseEvent } from "react";

import type { Guest } from "./guest-types";
import { isRowPress } from "./is-row-press";
import { keepView } from "./schedule-view";

// Opens a guest's page from a click on their row. Their name is the link for the keyboard.
export const useOpenGuest = ({ eventId, id: guestId }: Guest) => {
  const navigate = useNavigate();

  return (event: MouseEvent<HTMLElement>) => {
    if (!isRowPress(event)) {
      return;
    }

    navigate({
      params: { eventId, guestId },
      search: keepView,
      to: "/events/$eventId/responses/$guestId",
    });
  };
};
