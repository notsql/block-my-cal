import { JOINER } from "@/components/booking/message-markdown";
import { messageParts } from "@/components/booking/message-parts";

// Words in one line that share their formatting.
export interface Piece {
  bold: boolean;
  italic: boolean;
  link: string | null;
  text: string;
}

const MARKERS = /[\\*_[\]]/gu;
const ADDRESS_COLON = /:(?=\/\/)/gu;
const HREF_MARKERS = /[\\*_()<>]/gu;
const HREF_SPACES = /[\s\p{Cc}]/gu;
// In an address, markers that FormMessage would not keep as they are.
const LOOSE_MARKERS = /[\\[\]]|[*_]{2}|[*_]$/u;
const EDGE_SPACES = /^(?<before>\s*)(?<words>.*?)(?<after>\s*)$/su;
const STARTS_WITH_PUNCTUATION = /^[\p{P}\p{S}]/u;
const ENDS_WITH_PUNCTUATION = /[\p{P}\p{S}]$/u;
const ITEM_START = /^(?<number>\d*)(?=[-+.)])/u;
const SPACE = /\s/u;
const LAST_MARK = /!$/u;
const PLAIN = { bold: false, italic: false };

const isPlain = ({ bold, italic, link }: Piece): boolean =>
  !(bold || italic) && link === null;

const splitEdges = (text: string) => {
  const {
    after = "",
    before = "",
    words = "",
  } = EDGE_SPACES.exec(text)?.groups ?? {};

  return { after, before, words };
};

const mergePieces = (pieces: Piece[]): Piece[] => {
  const merged: Piece[] = [];

  for (const piece of pieces) {
    const last = merged.at(-1);

    if (
      last?.bold === piece.bold &&
      last.italic === piece.italic &&
      last.link === piece.link
    ) {
      last.text += piece.text;
    } else if (piece.text !== "") {
      merged.push({ ...piece });
    }
  }

  return merged;
};

// Markers do not work next to spaces, so spaces are left out of bold and italics.
const freeSpaces = (piece: Piece): Piece[] => {
  const { after, before, words } = splitEdges(piece.text);

  return [
    { ...piece, ...PLAIN, text: before },
    { ...piece, text: words },
    { ...piece, ...PLAIN, text: after },
  ];
};

const isTouching = (before?: Piece, after?: Piece): boolean =>
  before !== undefined &&
  after !== undefined &&
  before.text.trimEnd() === before.text &&
  after.text.trimStart() === after.text;

// A link whose words are its address, which guests get without any markers.
const freeAddress = (piece: Piece, index: number, all: Piece[]): Piece => {
  const [part] = messageParts(piece.text);
  const isBare =
    !(piece.bold || piece.italic) &&
    piece.link === piece.text &&
    part?.isLink === true &&
    part.text === piece.text &&
    !isTouching(all[index - 1], piece) &&
    !isTouching(piece, all[index + 1]);

  return isBare ? { ...piece, link: null } : piece;
};

const escapeText = (text: string): string =>
  text.replace(MARKERS, "\\$&").replace(ADDRESS_COLON, "\\:");

// Addresses stay as they are where FormMessage finds their end: at a space or the line's end.
const escapePlain = (text: string, endsLine: boolean): string =>
  messageParts(text)
    .map((part) => {
      const rest = text.slice(part.start + part.text.length);
      const isKept =
        part.isLink &&
        !LOOSE_MARKERS.test(part.text) &&
        (endsLine || SPACE.test(rest));

      return isKept ? part.text : escapeText(part.text);
    })
    .join("");

const writePiece = (piece: Piece, index: number, all: Piece[]): string => {
  const { bold, italic, text } = piece;
  const marker = `${bold ? "**" : ""}${italic ? "*" : ""}`;
  const before = all[index - 1];
  const after = all[index + 1];

  if (marker === "") {
    return isPlain(piece)
      ? escapePlain(text, after === undefined)
      : escapeText(text);
  }

  const touchesBefore = isTouching(before, piece);
  const touchesAfter = isTouching(piece, after);
  const afterMarker = touchesBefore && (before?.bold || before?.italic);
  const start = touchesBefore && STARTS_WITH_PUNCTUATION.test(text);
  const end = touchesAfter && ENDS_WITH_PUNCTUATION.test(text);

  return [
    afterMarker ? JOINER : "",
    marker,
    start ? JOINER : "",
    escapeText(text),
    end ? JOINER : "",
    marker,
  ].join("");
};

const escapeHref = (href: string): string =>
  href
    .trim()
    .replace(HREF_SPACES, encodeURIComponent)
    .replace(HREF_MARKERS, "\\$&");

const writeLinks = (pieces: Piece[]): string => {
  const written = pieces.map(writePiece);
  let line = "";
  let start = 0;

  while (start < pieces.length) {
    const link = pieces[start]?.link ?? null;
    let end = start + 1;

    while (end < pieces.length && pieces[end]?.link === link) {
      end += 1;
    }

    const text = written.slice(start, end).join("");
    const { after, before, words } = splitEdges(text);
    const isLink = link !== null && words !== "";

    // Right before a link, it would make an image.
    if (isLink && before === "") {
      line = line.replace(LAST_MARK, "\\!");
    }

    line += isLink ? `${before}[${words}](${escapeHref(link)})${after}` : text;
    start = end;
  }

  return line;
};

// One line of Markdown that FormMessage shows as these pieces.
export const writeLine = (pieces: Piece[]): string => {
  const words = mergePieces(mergePieces(pieces).flatMap(freeSpaces));
  const line = writeLinks(mergePieces(words.map(freeAddress))).trim();

  // Or it may start a list.
  return line.replace(ITEM_START, "$<number>\\");
};
