import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@bmc/ui/components/item";
import type { ReactNode } from "react";

export const SettingsRow = ({
  action,
  description,
  title,
}: {
  action?: ReactNode;
  description?: string;
  title: ReactNode;
}) => (
  <Item
    className="rounded-none border-x-0 border-t-0 px-5 last:border-b-0 sm:px-8 md:px-4 md:group-data-plain/settings-list:px-0 md:group-data-plain/settings-list:first:pt-0 md:group-data-plain/settings-list:last:pb-0"
    render={<li />}
    variant="outline"
  >
    <ItemContent className="min-w-0">
      <ItemTitle>{title}</ItemTitle>
      {description === undefined ? null : (
        <ItemDescription className="break-words tabular-nums">
          {description}
        </ItemDescription>
      )}
    </ItemContent>
    {action === undefined ? null : <ItemActions>{action}</ItemActions>}
  </Item>
);
