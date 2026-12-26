import type { KeyboardEvent } from "react";

const COMPOSING_KEY = 229;

// Whether a key belongs to typing in Chinese, Japanese and the like, where Enter picks a word.
// Safari has already ended the composition by that Enter, and only its key code tells.
export const isComposing = ({ keyCode, nativeEvent }: KeyboardEvent): boolean =>
  nativeEvent.isComposing || keyCode === COMPOSING_KEY;
