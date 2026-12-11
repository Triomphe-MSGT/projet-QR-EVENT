import { Link } from "react-router-dom";
import { ChevronDown, Compass, FileText, PenSquare, QrCode, ScanLine, Ticket } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { LEGAL_LINKS } from "../../config/site";
import { PASSWORD_HINT } from "../../features/auth/password";
import { t } from "@/i18n";

const GUIDES = [
  {
    title: t("Je participe"),
    steps: [
      { icon: Compass, title: t("Trouver"), text: t("Cherchez par nom, ville, date ou catégorie dans « Explorer ».") },
      { icon: Ticket, title: t("S'inscrire"), text: t("Ouvrez l'événement et touchez « S'inscrire » (ou « Réserver » pour un événement payant).") },
      { icon: QrCode, title: t("Entrer"), text: t("Présentez le QR code de l'onglet « Billets » à l'entrée.") },
    ],
  },
  {
    title: t("J'organise"),
    steps: [
      { icon: PenSquare, title: t("Publier"), text: t("Depuis le tableau de bord, créez l'événement en deux minutes.") },
      { icon: ScanLine, title: t("Scanner"), text: t("Le jour J, ouvrez « Scanner » et validez les billets à la caméra.") },
      { icon: FileText, title: t("Suivre"), text: t("Consultez les inscrits et téléchargez le rapport PDF ou CSV.") },
    ],
  },
];

const FAQ = [
  { q: t("Faut-il un compte pour s'inscrire ?"), a: t("Oui : le billet QR est rattaché à votre compte pour qu'il ne puisse servir qu'une fois. La création prend moins d'une minute, ou un clic avec Google. Mot de passe : ") + PASSWORD_HINT.charAt(0).toLowerCase() + PASSWORD_HINT.slice(1) },
  { q: t("Mon billet ne s'affiche pas, que faire ?"), a: t("Vérifiez que vous êtes connecté avec le bon compte, puis ouvrez l'onglet « Billets ». Les billets restent disponibles hors des heures de l'événement.") },
  { q: t("Comment devenir organisateur ?"), a: t("Dans « Profil », touchez « Devenir organisateur », remplissez le formulaire, puis saisissez le code reçu par e-mail. Il faut avoir 18 ans.") },
  { q: t("Le scan ne fonctionne pas ?"), a: t("Autorisez l'accès à la caméra, augmentez la luminosité du téléphone du participant ou saisissez le code du billet à la main.") },
  { q: t("Puis-je annuler mon inscription ?"), a: t("Oui, depuis le billet dans l'onglet « Billets », tant que l'événement n'a pas commencé.") },
];

/** Aide : deux guides en trois étapes et une FAQ. */
const HelpPage = () => (
  <MainLayout title={t("Aide")}>
    <div className="mx-auto max-w-3xl">
      <h1 className="page-title">{t("Aide")}</h1>
      <p className="mt-1 text-ink-500">{t("Tout ce qu'il faut savoir pour utiliser QR-Event.")}</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {GUIDES.map((guide) => (
          <section key={guide.title} className="card p-5">
            <h2 className="text-base font-semibold">{guide.title}</h2>
            <ol className="mt-4 space-y-4">
              {guide.steps.map(({ icon: Icon, title, text }, i) => (
                <li key={title} className="flex gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-coral"><Icon className="h-[18px] w-[18px]" /></span>
                  <span>
                    <span className="block text-sm font-medium">{i + 1}. {title}</span>
                    <span className="block text-sm text-ink-500">{text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>

      <h2 className="section-title mt-12">{t("Questions fréquentes")}</h2>
      <div className="mt-3 divide-y divide-ink-100 border-y border-ink-100">
        {FAQ.map(({ q, a }) => (
          <details key={q} className="group py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
              {q}
              <ChevronDown className="h-4 w-4 shrink-0 text-ink-400 transition group-open:rotate-180" />
            </summary>
            <p className="mt-2 text-sm text-ink-600">{a}</p>
          </details>
        ))}
      </div>

      <div className="mt-10 rounded-2xl bg-ink-50 p-5 text-center">
        <p className="font-medium">{t("Prêt à commencer ?")}</p>
        <Button asChild className="mt-3"><Link to="/events">{t("Explorer les événements")}</Link></Button>
      </div>

      {/* Le pied de page est masqué sur mobile : les liens légaux restent accessibles ici. */}
      <nav aria-label={t("Informations légales")} className="mt-8 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-ink-500">
        {LEGAL_LINKS.map((l) => (
          <Link key={l.to} to={l.to} className="hover:text-ink-900">{l.label}</Link>
        ))}
      </nav>
    </div>
  </MainLayout>
);

export default HelpPage;
