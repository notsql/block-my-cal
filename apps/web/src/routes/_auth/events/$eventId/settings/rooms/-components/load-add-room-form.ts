import { onDemand } from "@/components/form/on-demand";

export const addRoomFormCode = onDemand(async () => {
  const { AddRoomForm } = await import("./add-room-form");

  return AddRoomForm;
});
