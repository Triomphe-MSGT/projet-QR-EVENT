import { useCallback, useEffect, useRef, useState } from "react";

/** Copie un texte dans le presse-papiers ; `copied` repasse à false après 2 s. */
export const useCopyToClipboard = () => {
  const [copied, setCopied] = useState(false);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = useCallback(async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
      return true;
    } catch {
      return false;
    }
  }, []);
  return { copied, copy };
};
