import { onDemand } from "@/components/form/on-demand";

export const collaboratorsContentCode = onDemand(async () => {
  const { CollaboratorsContent } = await import("./collaborators-content");

  return CollaboratorsContent;
});
