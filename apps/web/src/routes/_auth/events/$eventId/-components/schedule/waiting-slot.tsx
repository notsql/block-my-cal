const plural = new Intl.PluralRules("en-GB");

// A guest still waiting: how many times they can make.
export const WaitingSlot = ({ picked }: { picked: number }) => {
  if (picked === 0) {
    return null;
  }

  return (
    <span className="text-muted-foreground inline-flex h-7 items-center text-sm tabular-nums">
      {plural.select(picked) === "one"
        ? "1 time picked"
        : `${picked} times picked`}
    </span>
  );
};
