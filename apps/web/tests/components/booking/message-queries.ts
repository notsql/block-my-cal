// The innermost element holding the whole of a message, whose links may split it up.
export const queryMessage = (
  message: string,
  inside: HTMLElement = document.body
): HTMLElement | null =>
  [...inside.querySelectorAll<HTMLElement>("*")].findLast(
    ({ textContent }) => textContent === message
  ) ?? null;

export const getMessage = (
  message: string,
  inside?: HTMLElement
): HTMLElement => {
  const found = queryMessage(message, inside);

  if (found === null) {
    throw new Error(`The message "${message}" is not on the page`);
  }

  return found;
};
