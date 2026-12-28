export const BannerTone = {
  Destructive: "destructive",
  Warning: "warning",
} as const;
export type BannerTone = (typeof BannerTone)[keyof typeof BannerTone];

export const BANNER_CLASS: Record<BannerTone, string> = {
  [BannerTone.Destructive]:
    "border-destructive bg-destructive/5 text-destructive",
  [BannerTone.Warning]: "border-warning bg-warning-tint text-warning-ink",
};

// Over the default button's look.
export const BANNER_BUTTON_CLASS: Record<BannerTone, string> = {
  [BannerTone.Destructive]: "bg-destructive hover:bg-destructive/90 text-white",
  [BannerTone.Warning]:
    "bg-warning-fill hover:bg-warning-fill/80 text-foreground",
};
