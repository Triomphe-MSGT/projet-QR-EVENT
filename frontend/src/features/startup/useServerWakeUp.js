import { useEffect, useState } from "react";
import { API_BASE_URL } from "../../slices/axiosInstance";

const SLOW_AFTER_MS = 2500; // au-delà : « Connexion au serveur… »
const WAKING_AFTER_MS = 8000; // au-delà : le serveur sort de veille
const GIVE_UP_AFTER_MS = 45000; // on laisse alors l'app s'afficher avec ses propres messages
const MIN_DISPLAY_MS = 700; // évite un flash si le serveur répond tout de suite

/**
 * Attend que le serveur réponde (GET /api/health) avant d'afficher l'application.
 * Le premier appel réveille aussi le serveur s'il était en veille.
 *
 * @returns {{ ready: boolean, phase: "starting" | "slow" | "waking" | "offline", retry: () => void }}
 */
export const useServerWakeUp = ({ enabled = true } = {}) => {
  const [ready, setReady] = useState(!enabled);
  const [phase, setPhase] = useState("starting");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    const startedAt = Date.now();
    const controller = new AbortController();
    const timers = [
      setTimeout(() => !cancelled && setPhase("slow"), SLOW_AFTER_MS),
      setTimeout(() => !cancelled && setPhase("waking"), WAKING_AFTER_MS),
      setTimeout(() => controller.abort(), GIVE_UP_AFTER_MS),
    ];

    const finish = () => {
      const wait = Math.max(0, MIN_DISPLAY_MS - (Date.now() - startedAt));
      setTimeout(() => !cancelled && setReady(true), wait);
    };

    fetch(`${API_BASE_URL}/health`, { signal: controller.signal, cache: "no-store" })
      .then(() => {
        // Le serveur répond, même avec une erreur : l'app peut démarrer
        if (!cancelled) finish();
      })
      .catch(() => {
        if (cancelled) return;
        if (!navigator.onLine) setPhase("offline");
        else finish();
      });

    return () => {
      cancelled = true;
      controller.abort();
      timers.forEach(clearTimeout);
    };
  }, [enabled, attempt]);

  const retry = () => {
    setPhase("starting");
    setAttempt((n) => n + 1);
  };

  return { ready, phase, retry };
};
