import { act } from "@testing-library/react";
import { vi } from "vitest";

// Lets all code already asked for with a dynamic import arrive and be shown.
export const waitForLoadedCode = async () => {
  await act(async () => {
    await vi.dynamicImportSettled();
  });
};
