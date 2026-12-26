// What is seen, without any text kept for screen readers.
export const visibleText = (element: HTMLElement): string => {
  const copy = element.cloneNode(true) as HTMLElement;
  for (const hidden of copy.querySelectorAll(".sr-only, [hidden]")) {
    hidden.remove();
  }

  return copy.textContent.trim();
};
