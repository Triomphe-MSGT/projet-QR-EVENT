import { Link } from "react-router-dom";
import { ShieldOff } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import { EmptyState } from "../../components/ui/States";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

const Unauthorized = () => (
  <MainLayout>
    <EmptyState
      icon={ShieldOff}
      title={t("Accès réservé")}
      text={t("Cette page n'est pas disponible avec votre compte.")}
      action={<Button asChild><Link to="/home">{t("Retour à l'accueil")}</Link></Button>}
      className="pt-20"
    />
  </MainLayout>
);

export default Unauthorized;
