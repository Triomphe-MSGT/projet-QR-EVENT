import { useSyncExternalStore } from "react";

/** Vrai quand l'écran correspond à la règle CSS (ex. "(min-width: 640px)") ; suit les changements (rotation, redimensionnement). */
export const useMediaQuery = (query) =>
  useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia?.(query);
      list?.addEventListener?.("change", notify);
      return () => list?.removeEventListener?.("change", notify);
    },
    () => Boolean(window.matchMedia?.(query).matches),
    () => false
  );

/** Écran « tablette ou plus » (640 px, comme le préfixe sm: de Tailwind). */
export const useIsWide = () => useMediaQuery("(min-width: 640px)");
