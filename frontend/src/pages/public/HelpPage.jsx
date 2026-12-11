import { Link } from "react-router-dom";
import { ChevronDown, Compass, FileText, PenSquare, QrCode, ScanLine, Ticket } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { LEGAL_LINKS } from "../../config/site";
import { PASSWORD_HINT } from "../../features/auth/password";

const GUIDES = [
  {
    title: "Je participe",
    steps: [
      { icon: Compass, title: "Trouver", text: "Cherchez par nom, ville, date ou catégorie dans « Explorer »." },
      { icon: Ticket, title: "S'inscrire", text: "Ouvrez l'événement et touchez « S'inscrire » (ou « Réserver » pour un événement payant)." },
      { icon: QrCode, title: "Entrer", text: "Présentez le QR code de l'onglet « Billets » à l'entrée." },
    ],
  },
  {
    title: "J'organise",
    steps: [
      { icon: PenSquare, title: "Publier", text: "Depuis le tableau de bord, créez l'événement en deux minutes." },
      { icon: ScanLine, title: "Scanner", text: "Le jour J, ouvrez « Scanner » et validez les billets à la caméra." },
      { icon: FileText, title: "Suivre", text: "Consultez les inscrits et téléchargez le rapport PDF ou CSV." },
    ],
  },
];

const FAQ = [
  { q: "Faut-il un compte pour s'inscrire ?", a: "Oui : le billet QR est rattaché à votre compte pour qu'il ne puisse servir qu'une fois. La création prend moins d'une minute, ou un clic avec Google. Mot de passe : " + PASSWORD_HINT.charAt(0).toLowerCase() + PASSWORD_HINT.slice(1) },
  { q: "Mon billet ne s'affiche pas, que faire ?", a: "Vérifiez que vous êtes connecté avec le bon compte, puis ouvrez l'onglet « Billets ». Les billets restent disponibles hors des heures de l'événement." },
  { q: "Comment devenir organisateur ?", a: "Dans « Profil », touchez « Devenir organisateur », remplissez le formulaire, puis saisissez le code reçu par e-mail. Il faut avoir 18 ans." },
  { q: "Le scan ne fonctionne pas ?", a: "Autorisez l'accès à la caméra, augmentez la luminosité du téléphone du participant ou saisissez le code du billet à la main." },
  { q: "Puis-je annuler mon inscription ?", a: "Oui, depuis le billet dans l'onglet « Billets », tant que l'événement n'a pas commencé." },
];

/** Aide : deux guides en trois étapes et une FAQ. */
const HelpPage = () => (
  <MainLayout title="Aide">
    <div className="mx-auto max-w-3xl">
      <h1 className="page-title">Aide</h1>
      <p className="mt-1 text-ink-500">Tout ce qu'il faut savoir pour utiliser QR-Event.</p>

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

      <h2 className="section-title mt-12">Questions fréquentes</h2>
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
        <p className="font-medium">Prêt à commencer ?</p>
        <Button asChild className="mt-3"><Link to="/events">Explorer les événements</Link></Button>
      </div>

      {/* Le pied de page est masqué sur mobile : les liens légaux restent accessibles ici. */}
      <nav aria-label="Informations légales" className="mt-8 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-ink-500">
        {LEGAL_LINKS.map((l) => (
          <Link key={l.to} to={l.to} className="hover:text-ink-900">{l.label}</Link>
        ))}
      </nav>
    </div>
  </MainLayout>
);

export default HelpPage;
