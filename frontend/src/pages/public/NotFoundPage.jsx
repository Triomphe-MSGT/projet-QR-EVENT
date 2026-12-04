import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import { EmptyState } from "../../components/ui/States";
import { Button } from "@/components/ui/button";

/** Page affichée pour toute adresse inconnue (avant : page entièrement blanche). */
const NotFoundPage = () => {
  return (
    <MainLayout title="Page introuvable">
      <EmptyState
        icon={Compass}
        title="Cette page n'existe pas"
        text="Le lien est peut-être incomplet, ou la page a été déplacée."
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild><Link to="/events">Explorer les événements</Link></Button>
            <Button asChild variant="outline"><Link to="/home">Accueil</Link></Button>
          </div>
        }
        className="pt-24"
      />
    </MainLayout>
  );
};

export default NotFoundPage;
