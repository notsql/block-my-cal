// What a guest can change from their booking's page. Their answers have a page of their own.
export const EditablePart = {
  Teams: "teams",
  Times: "times",
} as const;
export type EditablePart = (typeof EditablePart)[keyof typeof EditablePart];
