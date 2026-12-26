import { act, fireEvent } from "@testing-library/react";

const FOCUSABLE =
  "a[href], button, input, select, textarea, [tabindex], [contenteditable=true]";

const MOUSE = {
  button: 0,
  isPrimary: true,
  pointerId: 1,
  pointerType: "mouse",
};

// The first half of a click: the button goes down, and unless that was cancelled, focus goes to
// what was pressed, or is lost where nothing can take it.
export const mouseDown = (target: Element) => {
  fireEvent.pointerDown(target, { ...MOUSE, buttons: 1 });
  const carriesOn = fireEvent.mouseDown(target, { buttons: 1, detail: 1 });

  if (!carriesOn) {
    return;
  }

  const focusable = target.closest<HTMLElement>(FOCUSABLE);

  act(() => {
    if (focusable !== null && !focusable.matches(":disabled")) {
      focusable.focus();
      return;
    }

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });
};

// The second half. As in a browser, the click is of whatever holds both ends of the press, and
// misses an element that has gone meanwhile.
export const mouseUp = (target: Element, pressed = target) => {
  if (!target.isConnected) {
    return;
  }

  fireEvent.pointerUp(target, MOUSE);
  fireEvent.mouseUp(target, { detail: 1 });

  let clicked: Element | null = target;

  while (clicked !== null && !clicked.contains(pressed)) {
    clicked = clicked.parentElement;
  }

  if (clicked !== null) {
    fireEvent.click(clicked, { detail: 1 });
  }
};

// A whole mouse click, with every event a browser sends.
export const click = (target: Element) => {
  mouseDown(target);
  mouseUp(target);
};
