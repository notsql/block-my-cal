import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Vitest globals are off, so Testing Library cannot register its own cleanup.
afterEach(() => {
  cleanup();
});

// jsdom lays nothing out and leaves these out altogether, but a text editor asks where its caret
// is. A test file may choose to run without jsdom.
if (typeof document !== "undefined") {
  Object.assign(Range.prototype, {
    getBoundingClientRect: () => new DOMRect(),
    getClientRects: () => [new DOMRect()],
  });
  document.elementFromPoint = () => null;
}
