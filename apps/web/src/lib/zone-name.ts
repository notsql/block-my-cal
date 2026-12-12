// "Asia/Singapore" → "Singapore Standard Time" ("Singapore Time" when short):
// the words people know their zone by.
export const zoneName = (
  timeZone: string,
  length: "long" | "short" = "long"
): string => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    timeZoneName: length === "long" ? "longGeneric" : "shortGeneric",
  }).formatToParts(new Date());

  return parts.find(({ type }) => type === "timeZoneName")?.value ?? timeZone;
};
