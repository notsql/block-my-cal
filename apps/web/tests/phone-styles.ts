import { onTestFinished } from "vitest";

// jsdom loads no stylesheet, so for one test this adds what Tailwind's hiding classes do below `sm`.
const PHONE_STYLES = `
  .hidden, .max-sm\\:hidden { display: none; }
  .sr-only, .max-sm\\:sr-only { position: absolute; width: 1px; height: 1px; }
`;

export const applyPhoneStyles = (): void => {
  const style = document.createElement("style");
  style.textContent = PHONE_STYLES;
  document.head.append(style);

  onTestFinished(() => {
    style.remove();
  });
};

// Whether sighted people see this text inside the element, going by the styles above.
export const showsText = (element: HTMLElement, text: string): boolean =>
  [...element.querySelectorAll("*")]
    .filter((child) => child.textContent === text)
    .some((child) => {
      const { display, width } = getComputedStyle(child);

      return display !== "none" && width !== "1px";
    });
