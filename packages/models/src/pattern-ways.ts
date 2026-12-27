// How far a regex could backtrack: the most ways it could match an answer, told from its
// source alone. Only for one that compiles with the `u` flag.

// The longest answer a pattern is held against.
const UNBOUNDED = 500;

const GROUP_START = /\((?:\?(?:<?[=!]|<[^>]*>|[a-z-]*:))?/uy;
const CLASS = /\[(?:\\.|[^\]\\])*\]/suy;
const BACKREFERENCE = /\\[1-9k]/uy;
const CHARACTER = /\\[pPu]\{[^}]*\}|\\.|./suy;
const REPEAT =
  /(?:(?<sign>[*+?])|\{(?<least>\d+)(?<range>,(?<most>\d*))?\})\??/uy;

const repeatBounds = (
  groups: Record<string, string | undefined>
): { least: number; most: number } => {
  const { least, most, range, sign } = groups;

  if (sign !== undefined) {
    return {
      least: sign === "+" ? 1 : 0,
      most: sign === "?" ? 1 : Number.POSITIVE_INFINITY,
    };
  }

  if (range === undefined) {
    return { least: Number(least), most: Number(least) };
  }

  return {
    least: Number(least),
    most: most ? Number(most) : Number.POSITIVE_INFINITY,
  };
};

const repeatedWays = (
  ways: number,
  { least, most }: { least: number; most: number }
): number => {
  // Also keeps a refused item refused when it is repeated no times.
  if (ways === Number.POSITIVE_INFINITY) {
    return ways;
  }

  if (least === 0 && most === 1) {
    return ways + 1;
  }

  if (ways > 1) {
    return ways ** most;
  }

  return Math.max(1, Math.min(most, Math.max(UNBOUNDED, least)) - least + 1);
};

export const patternWays = (pattern: string): number => {
  let position = 0;

  const take = (part: RegExp): RegExpExecArray | null => {
    part.lastIndex = position;
    const found = part.exec(pattern);
    position += found?.[0].length ?? 0;

    return found;
  };

  const itemWays = (): number => {
    if (take(GROUP_START)) {
      const ways = alternativesWays();
      // The closing bracket.
      position += 1;

      return ways;
    }

    if (take(BACKREFERENCE)) {
      return Number.POSITIVE_INFINITY;
    }

    if (!take(CLASS)) {
      take(CHARACTER);
    }

    return 1;
  };

  const sequenceWays = (): number => {
    let ways = 1;

    while (
      position < pattern.length &&
      !"|)".includes(pattern.charAt(position))
    ) {
      const item = itemWays();
      const repeat = take(REPEAT);

      ways *= repeat?.groups
        ? repeatedWays(item, repeatBounds(repeat.groups))
        : item;
    }

    return ways;
  };

  const alternativesWays = (): number => {
    let ways = sequenceWays();

    while (pattern[position] === "|") {
      position += 1;
      ways += sequenceWays();
    }

    return ways;
  };

  return alternativesWays();
};
