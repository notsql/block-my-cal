// Where questions can be imported from, as the address says it.
export const ImportSource = {
  Google: "google",
  Link: "link",
} as const;

export type ImportSource = (typeof ImportSource)[keyof typeof ImportSource];
