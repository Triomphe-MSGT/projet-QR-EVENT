import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { Capacitor } from "@capacitor/core";
import { usePreferences } from "../../hooks/usePreferences";
import { hasSeenOnboarding } from "./storage";

const ONBOARDING_PATH = "/bienvenue";
const INTERESTS_PATH = "/centres-interet";
// Écrans jamais interrompus (connexion, code, liens reçus par e-mail ou partagés)
const OPEN_PATHS = [ONBOARDING_PATH, INTERESTS_PATH, "/login", "/verify-email", "/forgot-password", "/reset-password", "/i/", "/relais", "/paiement"];

const isOpen = (pathname) => OPEN_PATHS.some((p) => pathname === p || pathname.startsWith(p.endsWith("/") ? p : `${p}/`));

/**
 * Parcours du premier lancement :
 *  1. application mobile, jamais ouverte : présentation (/bienvenue) ;
 *  2. connecté sans centres d'intérêt : choix des catégories (/centres-interet).
 */
const FirstRunGate = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { token } = useSelector((s) => s.auth);
  const { data: preferences } = usePreferences({ enabled: Boolean(token) });

  useEffect(() => {
    if (isOpen(pathname)) return;
    if (Capacitor.isNativePlatform() && !token && !hasSeenOnboarding()) {
      navigate(ONBOARDING_PATH, { replace: true });
      return;
    }
    if (token && preferences && preferences.categories.length < preferences.minimum) {
      navigate(INTERESTS_PATH, { replace: true, state: { next: pathname } });
    }
  }, [pathname, token, preferences, navigate]);

  return null;
};

export default FirstRunGate;
