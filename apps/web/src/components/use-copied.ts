import { useEffect, useRef, useState } from "react";

const SHOWN_MS = 2000;

// Says for a moment that something was copied.
export const useCopied = () => {
  const [isCopied, setIsCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const showCopied = () => {
    window.clearTimeout(timer.current);
    setIsCopied(true);
    timer.current = window.setTimeout(() => setIsCopied(false), SHOWN_MS);
  };

  return { isCopied, showCopied };
};
