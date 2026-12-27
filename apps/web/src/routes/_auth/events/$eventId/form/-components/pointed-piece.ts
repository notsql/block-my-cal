// What a row can highlight: what it marks with `data-piece`, the parts of a question,
// and an event fact's line.
const PIECES = [
  "[data-piece]",
  "[data-slot=field-label]",
  "[data-slot=field-description]",
  "[data-slot=input]",
  "[data-slot=textarea]",
  "[data-slot=icon-line]",
].join(", ");

// Text shaded while pointed at, like the open editor's inputs. Always as round, so that the
// shade keeps its shape as it fades.
export const POINTED_TEXT =
  "data-pointed:bg-foreground/5 data-pointed:ring-foreground/5 rounded-sm ring-4 ring-transparent transition duration-200";

// An option's box comes before the text inside it, so the first match is the whole box.
export const findPiece = (
  row: Element,
  matches: (piece: Element) => boolean
): Element | undefined => [...row.querySelectorAll(PIECES)].find(matches);

// Marks one piece of a row, or none, in place of any marked before.
export const markPiece = (row: Element, piece?: Element) => {
  for (const marked of row.querySelectorAll("[data-pointed]")) {
    if (marked !== piece) {
      marked.removeAttribute("data-pointed");
    }
  }

  piece?.setAttribute("data-pointed", "");
};
