import type { ReactNode } from "react";

// The railed column every page sits in; FrameDivider draws the full-width lines across it.
export const PageFrame = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-svh flex-col overflow-x-clip px-3 sm:px-6">
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col border-x">
      {children}
    </div>
  </div>
);
