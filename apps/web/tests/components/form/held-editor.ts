import { act } from "@testing-library/react";
import { vi } from "vitest";

export const EDITOR = "@/components/form/rich-text-editor-field";

// The rich text editor's code as a dynamic import finds it: held back until `arrive`, or refused
// from `fail` until `recover`. Call before importing anything that may load it.
export const holdEditorCode = () => {
  let answer = Promise.withResolvers<object>();
  const asked = vi.fn(() => answer.promise);
  vi.doMock(EDITOR, asked);

  const settle = async () => {
    await act(async () => {
      await vi.dynamicImportSettled();
    });
  };

  return {
    arrive: async () => {
      answer.resolve(await vi.importActual(EDITOR));
      await settle();
    },
    fail: async () => {
      // Not a stray rejection where nothing has asked for it.
      answer.promise.catch(() => undefined);
      answer.reject(new Error("Failed to fetch dynamically imported module"));
      await settle();
    },
    // How often it has been asked for.
    requests: () => asked.mock.calls.length,
    // From here on, asking again waits for a new answer.
    recover: () => {
      answer = Promise.withResolvers<object>();
    },
  };
};

// What stands in for an editor that has not arrived.
export const queryBusy = () =>
  document.querySelector<HTMLElement>("form [aria-busy=true]");

export const getBusy = (): HTMLElement => {
  const busy = queryBusy();

  if (busy === null) {
    throw new Error("Nothing in the form is marked busy");
  }

  return busy;
};
