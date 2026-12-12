/**
 * Nouvelle version en ligne pendant que l'appli est ouverte.
 *
 * Chaque mise en ligne renomme les fichiers de l'appli. Un onglet resté ouvert (ou l'appli ajoutée
 * à l'écran d'accueil) réclame alors un fichier qui n'existe plus : sans protection, la page reste blanche.
 * On recharge une fois pour prendre la nouvelle version ; si ça recommence tout de suite, on n'insiste pas
 * (le message « Recharger » de AppErrorBoundary prend le relais), pour ne jamais boucler.
 */
const KEY = "qrevent.reloadedForUpdate";
const RETRY_AFTER_MS = 30_000;

/** Erreur de chargement d'un fichier de l'appli (messages de Chrome, Safari et Firefox). */
export const isStaleBuildError = (error) =>
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|ChunkLoadError|Loading chunk \S+ failed|not a valid JavaScript MIME type/i.test(
    String(error?.message || error || "")
  );

/** Recharge la page une fois (au plus toutes les 30 s). Renvoie true si le rechargement est lancé. */
export const reloadOnceForUpdate = () => {
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0);
    if (Date.now() - last < RETRY_AFTER_MS) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false; // sans stockage on ne peut pas éviter une boucle : on laisse le bouton « Recharger »
  }
  window.location.reload();
  return true;
};

/** Vite signale un fichier de page introuvable : on prend la nouvelle version. */
export const watchStaleBuild = () => {
  window.addEventListener("vite:preloadError", (event) => {
    if (reloadOnceForUpdate()) event.preventDefault();
  });
};
