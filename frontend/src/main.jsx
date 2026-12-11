import ReactDOM from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/bricolage-grotesque";
import "./index.css";
import { initTheme } from "./features/theme/theme";
import { i18nReady } from "./i18n";

// Thème (clair, sombre ou comme le téléphone) appliqué avant le premier affichage
initTheme();

// Les textes de l'application sont calculés à son chargement : on attend d'abord la langue
// (immédiat en français ; le dictionnaire anglais n'est téléchargé que pour l'anglais).
i18nReady
  .then(() => import("./root"))
  .then(({ default: Root }) => ReactDOM.createRoot(document.getElementById("root")).render(<Root />));
