import { fireEvent } from "@testing-library/react";

// Drags a mouse from one timetable cell to another, marking both and all between.
export const drag = (from: Element, to: Element) => {
  const mouse = { button: 0, pointerId: 1, pointerType: "mouse" };
  fireEvent.pointerDown(from, mouse);
  fireEvent.pointerEnter(to, mouse);
  fireEvent.pointerUp(to, mouse);
};
