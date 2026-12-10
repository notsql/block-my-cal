const plural = new Intl.PluralRules("en-GB");

export const hostsDescription = (unplacedHostCount: number): string => {
  if (unplacedHostCount === 0) {
    return "Hosts join free and mark the hours they can interview.";
  }

  return plural.select(unplacedHostCount) === "one"
    ? "1 host is not on a team yet, so they won't be scheduled."
    : `${unplacedHostCount} hosts are not on a team yet, so they won't be scheduled.`;
};
