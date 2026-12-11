import { Capacitor } from "@capacitor/core";

const PUBLIC_SITE_URL = (import.meta.env.VITE_SITE_URL || "https://projet-qr-event-uzrp.onrender.com").replace(/\/+$/, "");

/** Adresse à mettre dans les liens partagés. Dans l'app Android, la page s'appelle « https://localhost ». */
export const siteOrigin = () => (Capacitor.isNativePlatform() ? PUBLIC_SITE_URL : window.location.origin);
