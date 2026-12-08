import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { Capacitor } from "@capacitor/core";
import { hasSeenOnboarding } from "./storage";

const ONBOARDING_PATH = "/bienvenue";
// Écrans jamais interrompus (connexion, code, liens reçus par e-mail ou partagés)
const OPEN_PATHS = [ONBOARDING_PATH, "/centres-interet", "/login", "/verify-email", "/forgot-password", "/reset-password", "/i/", "/relais", "/paiement"];

const isOpen = (pathname) => OPEN_PATHS.some((p) => pathname === p || pathname.startsWith(p.endsWith("/") ? p : `${p}/`));

/**
 * Premier lancement de l'application mobile : présentation (/bienvenue), une fois par appareil.
 * Le choix des centres d'intérêt n'est proposé qu'à l'inscription (fin de la vérification
 * de l'e-mail, ou premier compte Google), jamais à une simple connexion ; on le modifie
 * ensuite dans Paramètres.
 */
const FirstRunGate = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { token } = useSelector((s) => s.auth);

  useEffect(() => {
    if (isOpen(pathname)) return;
    if (Capacitor.isNativePlatform() && !token && !hasSeenOnboarding()) {
      navigate(ONBOARDING_PATH, { replace: true });
    }
  }, [pathname, token, navigate]);

  return null;
};

export default FirstRunGate;
