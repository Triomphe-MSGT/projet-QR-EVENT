import { Link } from "react-router-dom";
import { ShieldOff } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import { EmptyState } from "../../components/ui/States";
import { Button } from "@/components/ui/button";

const Unauthorized = () => (
  <MainLayout>
    <EmptyState
      icon={ShieldOff}
      title="Accès réservé"
      text="Cette page n'est pas disponible avec votre compte."
      action={<Button asChild><Link to="/home">Retour à l'accueil</Link></Button>}
      className="pt-20"
    />
  </MainLayout>
);

export default Unauthorized;
