// The start of a line, inside any list items it opens.
const RULE =
  /^(?<start>(?:[ \t]*(?:[-*]|\d+\.)(?=[ \t]))*?[ \t]*)(?=(?<marker>[-*])(?:[ \t]*\k<marker>){2,}[ \t]*$)/gmu;
const OTHER_ITEM =
  /^(?<start>(?:[ \t]*(?:[-*]|\d+\.)(?=[ \t]))*[ \t]*\d*)(?=[+)](?:\s|$))/gmu;

const ESCAPED = /\\[!-/:-@[-`{-~]/u;
const TARGET = /\]\((?:[^\s()]|\([^\s()]*\))*/u;
const IMAGE = new RegExp(`!\\[[^\\]]*${TARGET.source}`, "u");
const EMPTY_LINK = /\[(?=\s*\]\()/u;
// Up to a bold marker, or the end of the link text it is in.
const ADDRESS = /https?:\/\/(?:(?!\*\*|\]\()[^\s<>"])+/u;
const SPANS = new RegExp(
  [ESCAPED, IMAGE, TARGET, EMPTY_LINK, ADDRESS]
    .map(({ source }) => source)
    .join("|"),
  "giu"
);

const ADDRESS_START = /^http/iu;
// Markers here may close the bold or italics around an address.
const ADDRESS_END = /[*_.,;:!?'’”»…。，、！？；：)\]}）]+$/u;

const escapeMarkers = (text: string, markers: RegExp): string =>
  text.replace(markers, (found) =>
    found.startsWith("\\") ? found : `\\${found}`
  );

const escapeSpan = (span: string): string => {
  if (span.startsWith("\\")) {
    return span;
  }

  if (span.startsWith("]")) {
    return escapeMarkers(span, /\\.|[*_]/gsu);
  }

  if (ADDRESS_START.test(span)) {
    const end = span.search(ADDRESS_END);
    const inside = end === -1 ? span : span.slice(0, end);

    return escapeMarkers(inside, /\\.|[*_]/gsu) + span.slice(inside.length);
  }

  return escapeMarkers(span, /\\.|[*_[\]]/gsu);
};

// Escapes what the Markdown parser cannot be told to leave as typed: rules, images, links
// without text, items starting "+" or "1)", and markers inside web addresses.
export const escapeMarkdown = (message: string): string =>
  message
    .replace(RULE, "$<start>\\")
    .replace(OTHER_ITEM, "$<start>\\")
    .replace(SPANS, escapeSpan);
