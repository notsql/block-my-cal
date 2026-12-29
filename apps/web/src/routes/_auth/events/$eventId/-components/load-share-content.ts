import { onDemand } from "@/components/form/on-demand";

export const shareContentCode = onDemand(async () => {
  const { ShareContent } = await import("./share-content");

  return ShareContent;
});
