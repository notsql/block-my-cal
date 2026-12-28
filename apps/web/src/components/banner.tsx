import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@bmc/ui/components/item";
import { cn } from "@bmc/ui/lib/utils";
import type { ReactNode } from "react";

import type { BannerTone } from "./banner-tones";
import { BANNER_CLASS } from "./banner-tones";

// Something to act on, all in one colour: a light fill, with the outline and words in full.
export const Banner = ({
  action,
  children,
  className,
  role,
  title,
  tone,
}: {
  // A button in the tone's BANNER_BUTTON_CLASS.
  action: ReactNode;
  children: ReactNode;
  className?: string;
  role?: "status";
  title: string;
  tone: BannerTone;
}) => (
  <Item
    className={cn("rounded-xl", BANNER_CLASS[tone], className)}
    role={role}
    variant="outline"
  >
    <ItemContent className="basis-full sm:basis-0">
      <ItemTitle>{title}</ItemTitle>
      <ItemDescription className="line-clamp-none text-inherit">
        {children}
      </ItemDescription>
    </ItemContent>
    <ItemActions>{action}</ItemActions>
  </Item>
);
