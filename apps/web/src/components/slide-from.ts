// "none" only fades.
export const SlideFrom = { End: "end", None: "none", Start: "start" } as const;
export type SlideFrom = (typeof SlideFrom)[keyof typeof SlideFrom];
