import { fireEvent } from "@testing-library/react";
import { vi } from "vitest";

import { editButtons, labels } from "./form-page";

const ROW_HEIGHT = 100;

// jsdom lays nothing out, so this stacks the questions and sections 100px apart, in order. An
// element is as tall as the rows it holds, or as the row it is in.
export const fakeRowLayout = () => {
  const rect = vi
    .spyOn(Element.prototype, "getBoundingClientRect")
    .mockImplementation(function measure(this: Element) {
      const edits = editButtons();
      let element: Element | null = this;
      let held: number[] = [];

      while (element !== null && held.length === 0) {
        const current: Element = element;
        held = edits.flatMap((edit, index) =>
          current.contains(edit) ? [index] : []
        );
        element = current.parentElement;
      }

      const top = (held[0] ?? 0) * ROW_HEIGHT;

      return new DOMRect(0, top, 600, Math.max(held.length, 1) * ROW_HEIGHT);
    });

  return () => {
    rect.mockRestore();
  };
};

// A mouse, so the page offers its drag handles.
export const stubFinePointer = () => {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: query.includes("fine") || query.includes("min-width"),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList
  );
};

export const handles = () => [
  ...document.querySelectorAll<HTMLElement>("[draggable=true]"),
];

// Drags a row or section by its handle to a place on the page and lets go. jsdom has no
// DragEvent, so mouse events carry the pointer's place and the data.
export const dragOnto = (label: string, target: HTMLElement, clientY = 0) => {
  const handle = handles()[labels().indexOf(label)];

  if (handle === undefined) {
    throw new Error(`"${label}" has no drag handle`);
  }

  const stored = new Map<string, string>();
  const dataTransfer = {
    dropEffect: "none",
    effectAllowed: "all",
    getData: (format: string) => stored.get(format) ?? "",
    setData: (format: string, data: string) => stored.set(format, data),
    setDragImage: vi.fn(),
    types: [],
  };
  const fire = (element: HTMLElement, name: string) => {
    const event = new MouseEvent(name, {
      bubbles: true,
      cancelable: true,
      clientX: 300,
      clientY,
    });
    Object.defineProperty(event, "dataTransfer", { value: dataTransfer });
    fireEvent(element, event);
  };

  fire(handle, "dragstart");
  fire(target, "dragenter");
  fire(target, "dragover");
  fire(target, "drop");
  fire(handle, "dragend");
};

// Drags one row or section over the upper or lower half of another and lets go.
export const drag = (label: string, half: "above" | "below", over: string) => {
  const overIndex = labels().indexOf(over);
  const target = editButtons()[overIndex];

  // Nothing can be dragged while an editor is open.
  if (handles().length === 0 || target === undefined) {
    return;
  }

  dragOnto(
    label,
    target,
    (overIndex + (half === "above" ? 0.25 : 0.75)) * ROW_HEIGHT
  );
};
