import { Link } from "react-router-dom";
import { ArrowRight, ScanLine, Ticket, Users } from "lucide-react";
import { LogoMark } from "../../../components/ui/Logo";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

/** Encart « organisateurs » : fond sombre, halo du dégradé de marque. */
const OrganizerBanner = ({ to }) => (
  <section className="relative overflow-hidden rounded-[2rem] bg-night p-6 text-white sm:p-10">
    <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-sunset opacity-40 blur-3xl" />
    <div className="pointer-events-none absolute -bottom-32 left-10 h-64 w-64 rounded-full bg-berry opacity-20 blur-3xl" />
    <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="max-w-lg">
        <LogoMark size={44} />
        <h2 className="mt-4 text-[26px] font-extrabold leading-tight text-white sm:text-3xl">{t("Vous organisez ? Lancez-vous en 2 minutes.")}</h2>
        <ul className="mt-4 flex flex-wrap gap-2 text-sm text-white/80">
          <li className="badge badge-glass"><Ticket className="h-3.5 w-3.5" />{" "}{t("Billets QR")}</li>
          <li className="badge badge-glass"><Users className="h-3.5 w-3.5" />{" "}{t("Suivi des inscrits")}</li>
          <li className="badge badge-glass"><ScanLine className="h-3.5 w-3.5" />{" "}{t("Scan à l'entrée")}</li>
        </ul>
      </div>
      <Button asChild size="lg" className="self-start sm:self-auto"><Link to={to}>
        {t("Créer mon événement")}{" "}<ArrowRight className="h-4 w-4" />
      </Link></Button>
    </div>
  </section>
);

export default OrganizerBanner;
