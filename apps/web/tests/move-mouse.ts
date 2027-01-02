import { fireEvent } from "@testing-library/react";

const withAncestors = (element: Element): Element[] =>
  element.parentElement === null
    ? [element]
    : [element, ...withAncestors(element.parentElement)];

// Moves a mouse from one element to another, with the events a browser sends on the way.
// Entering and leaving don't bubble, so each element crossed into or out of is told.
export const moveMouse = (from: Element, to: Element): void => {
  const left = withAncestors(from).filter((element) => !element.contains(to));
  const entered = withAncestors(to)
    .filter((element) => !element.contains(from))
    .toReversed();
  const send = (
    target: Element,
    type: "enter" | "leave" | "move" | "out" | "over",
    relatedTarget: Element | null = null
  ) => {
    const init = {
      bubbles: type !== "enter" && type !== "leave",
      relatedTarget,
    };

    fireEvent(
      target,
      new PointerEvent(`pointer${type}`, {
        ...init,
        pointerId: 1,
        pointerType: "mouse",
      })
    );
    fireEvent(target, new MouseEvent(`mouse${type}`, init));
  };

  send(from, "out", to);

  for (const element of left) {
    send(element, "leave", to);
  }

  send(to, "over", from);

  for (const element of entered) {
    send(element, "enter", from);
  }

  send(to, "move");
};
