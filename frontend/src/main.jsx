import ReactDOM from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/bricolage-grotesque";
import "./index.css";
import { initTheme } from "./features/theme/theme";
import { i18nReady } from "./i18n";
import { isStaleBuildError, reloadOnceForUpdate, watchStaleBuild } from "./app/staleBuild";

// Thème (clair, sombre ou comme le téléphone) appliqué avant le premier affichage
initTheme();
// Nouvelle version en ligne pendant que l'appli est ouverte : rechargement au lieu d'une page blanche
watchStaleBuild();

// Les textes de l'application sont calculés à son chargement : on attend d'abord la langue
// (immédiat en français ; le dictionnaire anglais n'est téléchargé que pour l'anglais).
i18nReady
  .then(() => import("./root"))
  .then(({ default: Root }) => ReactDOM.createRoot(document.getElementById("root")).render(<Root />))
  .catch((error) => {
    if (isStaleBuildError(error) && reloadOnceForUpdate()) return;
    // Dernier recours : un message simple à la place de l'écran de démarrage
    document.getElementById("root").innerHTML =
      '<p style="font-family:system-ui;text-align:center;margin-top:40vh;padding:0 24px">QR-Event n\'a pas pu se charger. <a href="/home">Recharger</a></p>';
  });
