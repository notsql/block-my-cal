import type { DetailedHTMLProps, HTMLAttributes } from "react";

// Google's picker elements, as React sees them: their attributes are all strings.
type PickerElement = DetailedHTMLProps<
  HTMLAttributes<HTMLElement>,
  HTMLElement
> &
  Record<`${string}-${string}`, string | undefined>;

declare module "react" {
  // biome-ignore lint/style/noNamespace: React declares its JSX types in this namespace.
  namespace JSX {
    interface IntrinsicElements {
      "drive-picker": PickerElement;
      "drive-picker-docs-view": PickerElement;
    }
  }
}
