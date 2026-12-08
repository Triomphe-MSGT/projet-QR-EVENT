import Navbar from "./Navbar";
import Footer from "./Footer";
import BottomTabBar from "./BottomTabBar";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";

/**
 * Gabarit commun.
 *  - noPadding : la page gère elle-même ses marges (pleine largeur)
 *  - immersive : sur mobile, pas de barre du haut (la page affiche sa propre en-tête)
 *  - hideTabs  : pas de barre d'onglets (ex. page avec barre d'action fixe)
 *  - title     : titre de l'écran (barre du haut sur mobile, onglet du navigateur)
 */
const MainLayout = ({ children, noPadding = false, immersive = false, hideTabs = false, title }) => {
  useDocumentTitle(title);
  // Hauteurs calculées en CSS (index.css) : barre du haut + barre d'état du téléphone
  const top = noPadding ? (immersive ? "offset-immersive" : "offset-appbar") : "offset-appbar-page";
  return (
  <div className="flex min-h-screen flex-col">
    <Navbar hideOnMobile={immersive} title={title} />
    <main className={`flex-grow ${top} ${hideTabs ? "pb-28 md:pb-24" : "offset-tabbar"} ${noPadding ? "" : "page"}`}>
      {children}
    </main>
    <Footer />
    {!hideTabs && <BottomTabBar />}
  </div>
  );
};

export default MainLayout;
