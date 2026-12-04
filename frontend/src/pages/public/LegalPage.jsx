import { Link } from "react-router-dom";
import { Mail, MessageCircle } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { LEGAL_LINKS, SITE, whatsappLink } from "../../config/site";

/*
 * Pages légales et contact.
 * Ces textes sont des MODÈLES de départ : faites-les relire par un juriste avant
 * la mise en ligne, et complétez les informations de src/config/site.js.
 */

const Section = ({ title, children }) => (
  <section className="mt-8">
    <h2 className="section-title">{title}</h2>
    <div className="mt-2 space-y-2 leading-relaxed text-ink-700">{children}</div>
  </section>
);

const MentionsContent = () => (
  <>
    <Section title="Éditeur">
      <p>{SITE.name} est édité par {SITE.publisher}, {SITE.address}.</p>
      <p>Contact : {SITE.email}</p>
    </Section>
    <Section title="Hébergement">
      <p>Le site est hébergé par {SITE.host}. Les images sont stockées chez Cloudinary.</p>
    </Section>
    <Section title="Propriété intellectuelle">
      <p>
        Le nom, le logo et l'interface de {SITE.name} appartiennent à leur éditeur. Les affiches, textes et photos
        des événements appartiennent aux organisateurs qui les publient, et restent sous leur responsabilité.
      </p>
    </Section>
  </>
);

const CguContent = () => (
  <>
    <Section title="Objet">
      <p>
        {SITE.name} permet de découvrir des événements, de s'y inscrire et d'y entrer avec un billet QR, et permet
        aux organisateurs de publier leurs événements et de contrôler les entrées.
      </p>
    </Section>
    <Section title="Compte">
      <p>
        Un compte est nécessaire pour recevoir un billet. Vous êtes responsable de la confidentialité de votre mot de
        passe et des informations que vous fournissez.
      </p>
    </Section>
    <Section title="Billets">
      <p>
        Chaque billet QR est personnel et ne peut être validé qu'une seule fois. Ne partagez pas votre QR code : la
        première personne qui le présente à l'entrée l'utilise.
      </p>
      <p>Vous pouvez annuler votre inscription depuis l'onglet « Billets » tant que l'événement n'a pas commencé.</p>
    </Section>
    <Section title="Organisateurs">
      <p>
        L'organisateur est seul responsable de son événement : exactitude des informations (date, lieu, prix),
        déroulement, sécurité et respect de la loi. {SITE.name} peut retirer tout événement trompeur, illégal ou
        contraire à ces conditions.
      </p>
    </Section>
    <Section title="Responsabilité">
      <p>
        {SITE.name} fournit l'outil de réservation et de contrôle. Il n'est pas l'organisateur des événements et ne
        peut être tenu responsable de leur annulation ou de leur déroulement.
      </p>
    </Section>
    <Section title="Modification">
      <p>Ces conditions peuvent évoluer. La date de dernière mise à jour figure en haut de cette page.</p>
    </Section>
  </>
);

const PrivacyContent = () => (
  <>
    <Section title="Données collectées">
      <p>
        Nom, adresse e-mail, mot de passe (chiffré, jamais lisible), et les informations demandées lors de
        l'inscription à un événement (métier, sexe). Pour les organisateurs : les informations de leurs événements.
      </p>
    </Section>
    <Section title="Pourquoi">
      <p>
        Créer votre billet, vérifier votre entrée, vous prévenir si un événement change, et donner à l'organisateur la
        liste de ses inscrits. Vos données ne sont jamais vendues.
      </p>
    </Section>
    <Section title="Qui les voit">
      <p>
        L'organisateur d'un événement voit les informations des personnes inscrites à cet événement uniquement. Nos
        prestataires techniques (hébergement, envoi d'e-mails, stockage d'images) les traitent pour notre compte.
      </p>
    </Section>
    <Section title="Durée de conservation">
      <p>Tant que votre compte existe. Si vous supprimez votre compte, vos données personnelles sont effacées.</p>
    </Section>
    <Section title="Vos droits">
      <p>
        Vous pouvez consulter, corriger ou supprimer vos données à tout moment depuis « Profil » puis « Paramètres du
        compte », ou en écrivant à {SITE.email}. Ce traitement respecte la réglementation camerounaise applicable à la
        protection des données personnelles.
      </p>
    </Section>
  </>
);

const ContactContent = () => {
  const wa = whatsappLink("Bonjour, j'ai une question sur QR-Event.");
  return (
    <>
      <p className="mt-4 text-ink-700">Une question sur un billet, un événement ou votre compte ? Écrivez-nous.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        {wa && (
          <Button asChild>
            <a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle /> WhatsApp</a>
          </Button>
        )}
        <Button asChild variant="outline">
          <a href={`mailto:${SITE.email}`}><Mail /> {SITE.email}</a>
        </Button>
      </div>
      <p className="mt-6 text-sm text-ink-500">
        Pour une question sur un événement précis (horaires, accès, remboursement), contactez directement son
        organisateur. Consultez aussi l'<Link to="/qrevent_help" className="text-coral hover:underline">aide</Link>.
      </p>
    </>
  );
};

const LEGAL_PAGES = {
  "mentions-legales": { title: "Mentions légales", Content: MentionsContent },
  cgu: { title: "Conditions d'utilisation", Content: CguContent },
  confidentialite: { title: "Politique de confidentialité", Content: PrivacyContent },
  contact: { title: "Contact", Content: ContactContent, noDate: true },
};

const LegalPage = ({ page }) => {
  const { title, Content, noDate } = LEGAL_PAGES[page];
  return (
    <MainLayout title={title}>
      <article className="mx-auto max-w-3xl">
        <h1 className="page-title">{title}</h1>
        {!noDate && <p className="mt-1 text-sm text-ink-500">Dernière mise à jour : {SITE.lastUpdate}</p>}
        <Content />
        <nav className="mt-12 flex flex-wrap gap-x-5 gap-y-2 border-t border-ink-100 pt-6 text-sm text-ink-500">
          {LEGAL_LINKS.filter((l) => l.to !== `/${page}`).map((l) => (
            <Link key={l.to} to={l.to} className="hover:text-ink-900">{l.label}</Link>
          ))}
        </nav>
      </article>
    </MainLayout>
  );
};

export default LegalPage;
