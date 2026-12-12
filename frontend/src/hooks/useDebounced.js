import { useEffect, useState } from "react";

/** Valeur qui suit `value` avec un léger retard : la recherche part quand on arrête de taper. */
export const useDebounced = (value, delay = 300) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
};
