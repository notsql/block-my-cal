import type { ReactNode } from "react";

// Edge to edge on a phone, a bordered box from md up.
export const SettingsList = ({ children }: { children: ReactNode }) => (
  <ul className="-mx-5 flex flex-col border-y sm:-mx-8 md:mx-0 md:rounded-xl md:border">
    {children}
  </ul>
);
