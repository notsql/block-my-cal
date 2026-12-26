const ADDRESS = /\bhttps?:\/\/[^\s<>"]+/giu;
const PUNCTUATION = /[.,;:!?'’”»…。，、！？；：]$/u;
const OPENING = "([{（";
const CLOSING = ")]}）";

export interface MessagePart {
  isLink: boolean;
  // Where it starts in the message.
  start: number;
  text: string;
}

// Whether the text ends with a closing bracket whose opening one is not in it.
const endsWithStrayBracket = (text: string): boolean => {
  const open: string[] = [];
  let isStray = false;

  for (const character of text) {
    isStray = false;

    if (OPENING.includes(character)) {
      open.push(character);
    }

    const kind = CLOSING.indexOf(character);

    if (kind !== -1) {
      const opening = open.lastIndexOf(OPENING.charAt(kind));
      isStray = opening === -1;
      open.splice(isStray ? open.length : opening);
    }
  }

  return isStray;
};

// An address without the punctuation of the sentence it is in.
const trimAddress = (address: string): string => {
  let trimmed = address;

  while (PUNCTUATION.test(trimmed) || endsWithStrayBracket(trimmed)) {
    trimmed = trimmed.slice(0, -1);
  }

  return trimmed;
};

// A message split into its web links and the text between them.
export const messageParts = (message: string): MessagePart[] => {
  const parts: MessagePart[] = [];
  let end = 0;

  for (const { 0: found, index } of message.matchAll(ADDRESS)) {
    const text = trimAddress(found);

    if (URL.canParse(text)) {
      parts.push(
        { isLink: false, start: end, text: message.slice(end, index) },
        { isLink: true, start: index, text }
      );
      end = index + text.length;
    }
  }

  parts.push({ isLink: false, start: end, text: message.slice(end) });

  return parts.filter(({ text }) => text !== "");
};
