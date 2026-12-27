// Whether a point on the screen is within an element, edges included, whatever lies on top.
// One that takes up no space, such as one not drawn, is never under a point.
export const isOver = (
  { clientX, clientY }: { clientX: number; clientY: number },
  element: Element
): boolean => {
  const { bottom, height, left, right, top, width } =
    element.getBoundingClientRect();

  if (width === 0 || height === 0) {
    return false;
  }

  return (
    clientX >= left && clientX <= right && clientY >= top && clientY <= bottom
  );
};
