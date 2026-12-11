import { Link } from "react-router-dom";
import { Compass, MessageCircle, QrCode, ScanLine, ShieldCheck, Sparkles, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

const POINTS = [
  { icon: Compass, title: t("Découvrir"), text: t("Concerts, ateliers, festivals, conférences : trouvez quoi faire près de chez vous.") },
  { icon: Ticket, title: t("Réserver"), text: t("Une inscription en quelques secondes, et votre billet reste dans votre téléphone.") },
  { icon: QrCode, title: t("Entrer"), text: t("Présentez votre QR code à l'entrée. Rien à imprimer.") },
  { icon: ScanLine, title: t("Organiser"), text: t("Publiez votre événement, invitez, vendez vos billets et contrôlez les entrées avec votre téléphone.") },
];

/** « À propos de QR-Event ». */
const AboutContent = () => (
  <>
    <p className="mt-4 text-lg leading-relaxed text-ink-700">
      {t("QR-Event est une plateforme camerounaise qui rassemble les événements et remplace les billets papier par un simple QR code.")}
    </p>
    <ul className="mt-8 grid gap-6 sm:grid-cols-2">
      {POINTS.map(({ icon: Icon, title, text }) => (
        <li key={title} className="flex gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-coral"><Icon className="h-5 w-5" /></span>
          <div>
            <h2 className="font-semibold text-ink-900">{title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-600">{text}</p>
          </div>
        </li>
      ))}
    </ul>
    <section className="mt-10">
      <h2 className="section-title flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-coral" />{" "}{t("Des événements de confiance")}</h2>
      <p className="mt-2 leading-relaxed text-ink-700">
        {t("Chaque organisateur se présente avant de publier. Le badge « Vérifié » signale ceux que notre équipe a contrôlés, et tout le monde peut signaler un événement douteux.")}
      </p>
    </section>
    <div className="mt-8 flex flex-wrap gap-3">
      <Button asChild><Link to="/devenir-organisateur"><Sparkles />{" "}{t("Devenir organisateur")}</Link></Button>
      <Button asChild variant="outline"><Link to="/contact"><MessageCircle />{" "}{t("Nous contacter")}</Link></Button>
    </div>
  </>
);

export default AboutContent;
