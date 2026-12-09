/**
 * Identifiant anonyme et aléatoire de ce navigateur (aucune donnée personnelle), gardé sur l'appareil.
 * Sert à compter une seule fois « Je suis intéressé(e) », même si l'adresse IP change.
 */
const KEY = "qrevent_visitor";

const randomId = () => {
  const bytes = new Uint8Array(18);
  (globalThis.crypto || window.crypto).getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

let memory = null;
export const getVisitorId = () => {
  try {
    let id = localStorage.getItem(KEY);
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(id || "")) {
      id = randomId();
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    // Stockage indisponible (navigation privée stricte) : identifiant valable jusqu'au rechargement
    memory ??= randomId();
    return memory;
  }
};
