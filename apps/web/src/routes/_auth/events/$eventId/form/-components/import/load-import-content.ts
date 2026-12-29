import { onDemand } from "@/components/form/on-demand";

export const importContentCode = onDemand(async () => {
  const { ImportContent } = await import("./import-content");

  return ImportContent;
});
