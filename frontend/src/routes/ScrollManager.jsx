import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Position de défilement de chaque page visitée (clé unique de l'entrée d'historique)
const positions = new Map();
const RESTORE_FRAMES = 60; // environ 1 s : le temps que la page (données en cache, images) s'affiche

const scrollToY = (top) => window.scrollTo({ top, left: 0, behavior: "instant" });

/**
 * Défilement comme dans une application :
 *  - nouvelle page (lien, bouton) : en haut ;
 *  - retour arrière / avant : là où on était ;
 *  - même page, paramètres changés (filtres) : on ne bouge pas ;
 *  - adresse remplacée sans changer de page (state.keepScroll, ex. ancien lien → adresse lisible) : on ne bouge pas.
 */
const ScrollManager = () => {
  const { pathname, key, state } = useLocation();
  const navigationType = useNavigationType();
  const currentKey = useRef(key);
  const previousPath = useRef(pathname);

  // Le navigateur ne restaure pas tout seul (il le ferait trop tôt, avant l'affichage de la page)
  useEffect(() => {
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
  }, []);

  // Mémorise en continu la position de la page affichée
  useEffect(() => {
    let frame = 0;
    const save = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => positions.set(currentKey.current, window.scrollY));
    };
    window.addEventListener("scroll", save, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", save);
    };
  }, []);

  useLayoutEffect(() => {
    currentKey.current = key;
    const samePage = previousPath.current === pathname;
    previousPath.current = pathname;

    if (navigationType === "POP") {
      const target = positions.get(key) || 0;
      // La page peut s'afficher en plusieurs temps : on réessaie jusqu'à atteindre la position
      let frame = 0;
      let tries = 0;
      const restore = () => {
        scrollToY(target);
        tries += 1;
        if (Math.abs(window.scrollY - target) > 2 && tries < RESTORE_FRAMES) frame = requestAnimationFrame(restore);
      };
      restore();
      // L'utilisateur fait défiler lui-même : on arrête de le ramener
      const stop = () => cancelAnimationFrame(frame);
      window.addEventListener("wheel", stop, { passive: true, once: true });
      window.addEventListener("touchstart", stop, { passive: true, once: true });
      return () => {
        stop();
        window.removeEventListener("wheel", stop);
        window.removeEventListener("touchstart", stop);
      };
    }
    if (!samePage && !state?.keepScroll) scrollToY(0);
    return undefined;
  }, [key, pathname, navigationType, state]);

  return null;
};

export default ScrollManager;
