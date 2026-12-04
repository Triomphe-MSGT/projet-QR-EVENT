import { useEffect } from "react";

const BASE = "QR-Event";

/**
 * Donne à l'onglet du navigateur un titre propre à la page (« Festival Kouna · QR-Event »)
 * au lieu de « QR-Event » partout. Utile pour l'historique, les favoris et le partage.
 */
export const useDocumentTitle = (title) => {
  useEffect(() => {
    document.title = title ? `${title} · ${BASE}` : BASE;
    return () => {
      document.title = BASE;
    };
  }, [title]);
};
