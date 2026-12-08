/**
 * Thème de l'application : « clair », « sombre » ou « système » (comme le téléphone).
 * Le choix est gardé sur l'appareil ; la classe `dark` est posée sur <html>.
 * Dans l'application mobile, la couleur des icônes de la barre d'état suit le thème.
 */
import * as CapacitorCore from "@capacitor/core";

export const THEMES = ["system", "light", "dark"];
const KEY = "qrevent.theme";
const media = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

export const getStoredTheme = () => {
  try {
    const value = localStorage.getItem(KEY);
    return THEMES.includes(value) ? value : "system";
  } catch {
    return "system";
  }
};

/** Thème réellement affiché (« system » résolu selon le téléphone). */
export const resolveTheme = (theme = getStoredTheme()) => (theme === "system" ? (media?.matches ? "dark" : "light") : theme);

const syncStatusBar = (resolved) => {
  const { Capacitor, SystemBars } = CapacitorCore;
  if (!Capacitor?.isNativePlatform?.() || !SystemBars?.setStyle) return;
  // « DARK » : icônes claires, pour un fond sombre ; « LIGHT » : icônes foncées
  SystemBars.setStyle({ style: resolved === "dark" ? "DARK" : "LIGHT" }).catch(() => {});
};

export const applyTheme = (theme = getStoredTheme()) => {
  const resolved = resolveTheme(theme);
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolved === "dark" ? "#161B22" : "#FFFFFF");
  syncStatusBar(resolved);
  return resolved;
};

export const setTheme = (theme) => {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* stockage indisponible : le choix vaut pour cette session */
  }
  return applyTheme(theme);
};

/** À appeler une fois au démarrage : applique le thème et suit les changements du téléphone. */
export const initTheme = () => {
  applyTheme();
  media?.addEventListener?.("change", () => {
    if (getStoredTheme() === "system") applyTheme("system");
  });
};
