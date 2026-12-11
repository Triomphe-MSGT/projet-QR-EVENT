import { useEffect, useState } from "react";
import api from "../slices/axiosInstance";
import { t } from "@/i18n";

/** Coordonnées GPS d'un événement via le géocodeur du backend (/api/geocode). */
export const useEventLocation = (event) => {
  const [state, setState] = useState({ coords: null, loading: true, error: "" });
  const address = [event?.neighborhood, event?.city, event?.country].filter(Boolean).join(", ");

  useEffect(() => {
    let cancelled = false;
    if (!address) {
      setState({ coords: null, loading: false, error: t("Adresse non précisée.") });
      return undefined;
    }
    setState({ coords: null, loading: true, error: "" });
    api
      .get("/geocode", { params: { q: address } })
      .then(({ data }) => {
        const geometry = data?.[0]?.geometry;
        if (!geometry) throw new Error("introuvable");
        const [lng, lat] = geometry.coordinates;
        if (!cancelled) setState({ coords: { lat, lng }, loading: false, error: "" });
      })
      .catch(() => !cancelled && setState({ coords: null, loading: false, error: t("Carte indisponible pour cette adresse.") }));
    return () => {
      cancelled = true;
    };
  }, [address]);

  return { ...state, address };
};
