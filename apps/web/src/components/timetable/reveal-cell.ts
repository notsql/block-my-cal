// Brings a cell only partly showing, mostly under the time column, fully into view: the
// browser's own focus scroll leaves it there. From sm up the grid doesn't scroll, so it stays.
export const revealCell = (cell: HTMLElement | undefined): void => {
  const scroller = cell?.closest("table")?.parentElement;

  if (!(cell && scroller)) {
    return;
  }

  if (getComputedStyle(scroller).overflowX === "visible") {
    return;
  }

  cell.scrollIntoView({ block: "nearest", inline: "nearest" });
};
