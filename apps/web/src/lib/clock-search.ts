const DIGITS = /^\d+$/u;
const HALF_OF_DAY = /[ap]m$/u;
const SPACES = /\s+/gu;
const MIDNIGHT = /^0{1,2}$/u;
const NOON = 12;

type FormatOption = (value: number) => string;

const normalise = (text: string): string =>
  text.toLowerCase().replaceAll(SPACES, "");

// "09" and "30", but not "9 am".
export const isNumberLabel = (label: string): boolean => DIGITS.test(label);

// In 12-hour time a 24-hour number still names its hour: "14" is 2 pm and "0" is 12 am.
const isTwentyFourHour = (option: number, text: string): boolean => {
  if (option === 0) {
    return MIDNIGHT.test(text);
  }

  return option > NOON && text === String(option);
};

// Whether an option belongs in the list while this is typed: "9" finds "09", "2pm" "2 pm".
export const matchesClock = (
  option: number,
  typed: string,
  format: FormatOption
): boolean => {
  const text = normalise(typed);
  const label = normalise(format(option));

  if (label.startsWith(text)) {
    return true;
  }

  if (isNumberLabel(label)) {
    return String(option).startsWith(text);
  }

  return isTwentyFourHour(option, text);
};

const isNamed = (
  option: number,
  text: string,
  format: FormatOption
): boolean => {
  const label = normalise(format(option));

  if (label === text) {
    return true;
  }

  if (isNumberLabel(label)) {
    return String(option) === text;
  }

  return (
    label.replace(HALF_OF_DAY, "") === text || isTwentyFourHour(option, text)
  );
};

// The one option the text names, or null when none or several do: "2" could be 2 am or 2 pm.
export const namedClock = (
  options: number[],
  typed: string,
  format: FormatOption
): number | null => {
  const text = normalise(typed);
  const [only = null, ...others] = options.filter((option) =>
    isNamed(option, text, format)
  );

  return others.length === 0 ? only : null;
};

// The options the text names come first, so "1" offers 1 am and 1 pm ahead of 10 am. Each
// group keeps its order.
export const namedFirst = (
  options: number[],
  typed: string,
  format: FormatOption
): number[] => {
  const text = normalise(typed);
  const named = options.filter((option) => isNamed(option, text, format));

  return [...named, ...options.filter((option) => !named.includes(option))];
};
