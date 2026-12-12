import { Link } from "react-router-dom";
import MainLayout from "../../components/layout/MainLayout";
import { LEGAL_LINKS, SITE, filled } from "../../config/site";
import AboutContent from "./AboutContent";
import ContactContent from "./ContactContent";
import { t } from "@/i18n";

/*
 * Pages légales, contact et à propos.
 * Faites relire ces textes par un juriste, et complétez src/config/site.js.
 * Si l'application change (données, paiement, règles), mettez ces textes à jour.
 */

const Section = ({ title, children }) => (
  <section className="mt-8">
    <h2 className="section-title">{title}</h2>
    <div className="mt-2 space-y-2 leading-relaxed text-ink-700">{children}</div>
  </section>
);

const Items = ({ children }) => <ul className="list-disc space-y-1.5 pl-5">{children}</ul>;
const TextLink = ({ to, children }) => <Link to={to} className="text-coral underline underline-offset-2">{children}</Link>;

const MentionsContent = () => (
  <>
    <Section title={t("Éditeur")}>
      {filled(SITE.publisher) ? (
        <p>{SITE.name}{" "}{t("est édité par")}{" "}{SITE.publisher}{filled(SITE.address) ? `, ${SITE.address}` : ""}.</p>
      ) : (
        <p>{SITE.name}{" "}{t("est une plateforme d'événements éditée au Cameroun.")}</p>
      )}
      <p>
        {t("Pour nous joindre :")}{" "}<TextLink to="/contact">{t("Nous contacter")}</TextLink>
        {filled(SITE.email) ? ` ou ${SITE.email}` : ""}.
      </p>
    </Section>
    <Section title={t("Propriété intellectuelle")}>
      <p>
        {t("Le nom, le logo et l'interface de")}{" "}{SITE.name}{" "}{t("appartiennent à leur éditeur. Les affiches, textes, photos et vidéos des événements appartiennent à leurs auteurs. L'organisateur qui les publie garantit qu'il en a le droit.")}
      </p>
      <p>{t("Vous êtes l'auteur d'un contenu publié sans votre accord ?")}{" "}<TextLink to="/contact">{t("Écrivez-nous")}</TextLink>{" "}{t("pour le faire retirer.")}</p>
    </Section>
    <Section title={t("Cartes")}>
      <p>{t("Les cartes viennent d'OpenStreetMap, © les contributeurs d'OpenStreetMap.")}</p>
    </Section>
    <Section title={t("Crédits photos")}>
      <p>{t("Photos de la présentation de l'application :")}</p>
      <Items>
        <li>
          {t("« Jeunesse et culture camerounaise », par Simbanematick,")}{" "}
          <a href="https://commons.wikimedia.org/wiki/File:Jeunesse_et_culture_camerounaise.jpg" className="text-coral underline underline-offset-2" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>
          {", "}<a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" className="text-coral underline underline-offset-2" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>{"."}
        </li>
        <li>
          {t("« Jeunes festivaliers Nyang Nyang 6 », par Sidoine Mbogni,")}{" "}
          <a href="https://commons.wikimedia.org/wiki/File:Jeunes_festivaliers_Nyang_Nyang_6.jpg" className="text-coral underline underline-offset-2" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>
          {", "}<a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" className="text-coral underline underline-offset-2" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>{"."}
        </li>
        <li>{t("Autres photos : Pexels (licence gratuite).")}</li>
      </Items>
      <p>{t("Les photos ont été recadrées pour l'écran du téléphone.")}</p>
    </Section>
    <Section title={t("Droit applicable")}>
      <p>{t("Ce site est soumis au droit camerounais.")}</p>
    </Section>
  </>
);

const CguContent = () => (
  <>
    <p className="mt-4 leading-relaxed text-ink-700">{t("En utilisant")}{" "}{SITE.name}{t(", vous acceptez les règles ci-dessous.")}</p>
    <Section title={t("1. Ce que fait QR-Event")}>
      <p>
        {SITE.name}{" "}{t("permet de découvrir des événements, de s'y inscrire et d'y entrer avec un billet QR. Les organisateurs y publient leurs événements et contrôlent les entrées.")}{" "}{SITE.name}{" "}{t("n'organise pas ces événements.")}
      </p>
    </Section>
    <Section title={t("2. Votre compte")}>
      <Items>
        <li>{t("Donnez des informations vraies et une adresse e-mail qui vous appartient.")}</li>
        <li>{t("Gardez votre mot de passe secret : vous êtes responsable de ce qui est fait avec votre compte.")}</li>
        <li>{t("Vous pouvez supprimer votre compte à tout moment dans « Paramètres ».")}</li>
      </Items>
    </Section>
    <Section title={t("3. Billets")}>
      <Items>
        <li>{t("Chaque billet QR est personnel et ne fonctionne qu'une fois. Ne le publiez pas : la première personne qui le présente l'utilise.")}</li>
        <li>{t("Vous pouvez annuler votre inscription depuis « Billets » tant que l'événement n'a pas commencé.")}</li>
        <li>{t("L'organisateur peut refuser l'entrée à une personne sans billet valable.")}</li>
      </Items>
    </Section>
    <Section title={t("4. Paiement et remboursement")}>
      <Items>
        <li>{t("Pour un paiement convenu sur WhatsApp, vous payez directement l'organisateur :")}{" "}{SITE.name}{" "}{t("ne reçoit pas cet argent et ne peut pas le rembourser.")}</li>
        <li>{t("Le billet est envoyé quand l'organisateur confirme avoir reçu le paiement.")}</li>
        <li>{t("Si un événement est annulé, l'organisateur doit rembourser les participants.")}</li>
        <li>{t("Ne payez pas si quelque chose vous semble louche : utilisez « Signaler cet événement ».")}</li>
      </Items>
    </Section>
    <Section title={t("5. Devenir organisateur")}>
      <Items>
        <li>{t("Il faut avoir 18 ans au moins, remplir le formulaire avec des informations vraies et confirmer son e-mail.")}</li>
        <li>{t("C'est gratuit pendant le lancement. Des frais uniques pourront ensuite être demandés : le montant sera affiché avant l'inscription, et remboursé si la demande est refusée.")}</li>
        <li>{t("L'organisateur est responsable de son événement : date, lieu, prix, sécurité, autorisations et respect de la loi.")}</li>
        <li>{t("Il s'engage à organiser l'événement comme annoncé et à rembourser les participants en cas d'annulation.")}</li>
        <li>{t("Il n'utilise les informations de ses inscrits que pour son événement. S'il ajoute des invités, il doit avoir leur accord.")}</li>
      </Items>
    </Section>
    <Section title={t("6. Badge « Vérifié »")}>
      <p>
        {SITE.name}{" "}{t("seul donne ou retire ce badge, après ses propres contrôles. Il aide à faire confiance, mais il ne garantit pas la qualité ni la tenue d'un événement.")}
      </p>
    </Section>
    <Section title={t("7. Ce qui est interdit")}>
      <Items>
        <li>{t("les faux événements, les arnaques et l'usage du nom d'une autre personne ;")}</li>
        <li>{t("les contenus pornographiques ou sexuels ;")}</li>
        <li>{t("les contenus haineux, violents, discriminatoires ou illégaux ;")}</li>
        <li>{t("les images et textes utilisés sans en avoir le droit ;")}</li>
        <li>{t("la revente ou la copie de billets, et toute tentative de piratage.")}</li>
      </Items>
    </Section>
    <Section title={t("8. Signalement et suspension")}>
      <p>
        {t("Toute personne connectée peut signaler un événement.")}{" "}{SITE.name}{" "}{t("peut masquer ou supprimer un événement, et suspendre un compte, s'il ne respecte pas ces règles. Vous pouvez contester une décision en")}{" "}<TextLink to="/contact">{t("nous écrivant")}</TextLink>.
      </p>
    </Section>
    <Section title={t("9. Événements relayés")}>
      <p>
        {t("Certains événements, marqués « Relayé par QR-Event », viennent d'annonces publiques. Les billets se prennent auprès de leur organisateur, qui peut demander le retrait de l'annonce à tout moment.")}
      </p>
    </Section>
    <Section title={t("10. Responsabilité")}>
      <p>
        {SITE.name}{" "}{t("fait de son mieux pour que le service fonctionne, mais des pannes sont possibles.")}{" "}{SITE.name}{" "}{t("n'est pas responsable de l'annulation, du déroulement ou de la qualité d'un événement, dans les limites permises par la loi.")}
      </p>
    </Section>
    <Section title={t("11. Modification et droit applicable")}>
      <p>{t("Ces règles peuvent changer : la date de mise à jour est en haut de cette page. Elles suivent le droit camerounais. En cas de désaccord, écrivez-nous d'abord pour chercher une solution.")}</p>
    </Section>
  </>
);

/** [donnée, à quoi elle sert] */
const DATA_USES = [
  [t("Nom et photo"), t("Vous identifier, écrire votre nom sur vos billets et vous reconnaître à l'entrée.")],
  [t("E-mail"), t("Vous connecter, confirmer votre compte, envoyer vos billets et les messages importants.")],
  [t("Mot de passe"), t("Protéger votre compte. Il est transformé avant d'être enregistré : personne ne peut le lire.")],
  [t("Téléphone"), t("Permettre à l'organisateur de vous joindre. Pour un organisateur : recevoir les demandes de billets sur WhatsApp et confirmer son numéro.")],
  [t("Métier et sexe"), t("Aider l'organisateur à connaître son public (liste et statistiques des inscrits).")],
  [t("Centres d'intérêt"), t("Vous montrer d'abord les événements qui peuvent vous plaire.")],
  [t("Inscriptions et billets"), t("Contrôler les entrées et éviter qu'un billet serve deux fois.")],
  [t("Paiements"), t("Émettre votre billet et garder une preuve en cas de litige.")],
  [t("Âge, ville et motivation des organisateurs"), t("Vérifier qu'ils ont 18 ans et lutter contre les faux événements.")],
  [t("Signalements et messages"), t("Vérifier un événement douteux et vous répondre.")],
];

const PrivacyContent = () => (
  <>
    <div className="mt-4 rounded-2xl bg-ink-50 p-5 text-ink-700">
      <p className="font-semibold text-ink-900">{t("En bref")}</p>
      <div className="mt-2"><Items>
        <li>{t("Nous ne vendons jamais vos données, et il n'y a pas de publicité.")}</li>
        <li>{t("L'organisateur voit seulement les personnes inscrites à ses événements.")}</li>
        <li>{t("Vous pouvez supprimer votre compte vous-même.")}</li>
      </Items></div>
    </div>
    <Section title={t("Ce que nous collectons")}>
      <Items>
        <li><strong>{t("Votre compte :")}</strong>{" "}{t("nom, e-mail, mot de passe (illisible, même pour nous), photo, centres d'intérêt. Avec Google : nom, e-mail et photo de votre compte Google.")}</li>
        <li><strong>{t("Vos inscriptions :")}</strong>{" "}{t("nom, e-mail, téléphone, métier et sexe demandés par le formulaire, vos billets et votre entrée à l'événement.")}</li>
        <li><strong>{t("Si vous devenez organisateur :")}</strong>{" "}{t("métier, âge, sexe, ville, quartier, téléphone, motivation, lien de réseau social et numéro de transaction s'il y a des frais. La motivation, la ville et le quartier ne sont vus que par l'équipe")}{" "}{SITE.name}.</li>
        <li><strong>{t("Si un organisateur vous invite :")}</strong>{" "}{t("votre nom et votre téléphone ou e-mail, qu'il nous a donnés.")}</li>
        <li><strong>{t("Vos paiements :")}</strong>{" "}{t("montant, date et référence. Nous n'avons jamais votre code secret Mobile Money.")}</li>
        <li><strong>{t("Vos signalements et messages :")}</strong>{" "}{t("votre nom n'est pas montré à l'organisateur signalé.")}</li>
      </Items>
      <p>{t("La caméra sert seulement à lire les QR codes : aucune image n'est enregistrée.")}</p>
    </Section>
    <Section title={t("Comment nous utilisons vos données")}>
      <p>{t("Chaque information a un but précis. Nous ne l'utilisons pour rien d'autre.")}</p>
      <dl className="divide-y divide-ink-100 rounded-2xl border border-ink-100">
        {DATA_USES.map(([data, use]) => (
          <div key={data} className="grid gap-1 p-4 sm:grid-cols-[200px_1fr] sm:gap-4">
            <dt className="font-semibold text-ink-900">{data}</dt>
            <dd>{use}</dd>
          </div>
        ))}
      </dl>
    </Section>
    <Section title={t("Qui les voit")}>
      <Items>
        <li><strong>{t("L'organisateur")}</strong>{" "}{t("d'un événement : les informations de ses inscrits et invités.")}</li>
        <li><strong>{t("L'équipe")}{" "}{SITE.name}</strong>{t(", pour l'assistance et la sécurité.")}</li>
        <li><strong>{t("Nos prestataires techniques :")}</strong>{" "}{t("Render (hébergement), Cloudinary (images), Brevo ou Gmail (e-mails), Google (connexion, si vous la choisissez), OpenStreetMap (carte) et, quand il est activé, le service de paiement.")}</li>
        <li><strong>{t("Les autorités")}</strong>{t(", si la loi nous y oblige.")}</li>
      </Items>
      <p>{t("Certains de ces prestataires sont hors du Cameroun, notamment aux États-Unis et en Europe : vos données peuvent y être traitées.")}</p>
    </Section>
    <Section title={t("Combien de temps")}>
      <Items>
        <li><strong>{t("Compte :")}</strong>{" "}{t("jusqu'à ce que vous le supprimiez.")}</li>
        <li><strong>{t("Événement :")}</strong>{" "}{t("il quitte le site, avec ses inscriptions et invitations, environ 2 jours après sa fin. L'organisateur garde un résumé sans nom de participant.")}</li>
        <li><strong>{t("Notifications :")}</strong>{" "}{t("90 jours.")}{" "}<strong>{t("Signalements :")}</strong>{" "}{t("un an.")}</li>
        <li><strong>{t("Paiements :")}</strong>{" "}{t("gardés comme preuve, même après la suppression du compte.")}</li>
      </Items>
    </Section>
    <Section title={t("Sur votre appareil")}>
      <p>
        {SITE.name}{" "}{t("garde sur votre appareil votre connexion, vos réglages (thème, langue) et un numéro anonyme qui évite de compter deux fois la même personne. Aucun cookie publicitaire ni outil de suivi.")}
      </p>
    </Section>
    <Section title={t("Vos droits")}>
      <p>
        {t("Vous pouvez demander à voir, corriger ou effacer vos données, ou vous opposer à leur utilisation. Corrigez votre profil dans « Profil », supprimez votre compte dans « Paramètres », ou")}{" "}<TextLink to="/contact">{t("écrivez-nous")}</TextLink>.
      </p>
      <p>
        {t("Au Cameroun, vos données sont protégées par la loi n° 2024/017 du 23 décembre 2024 relative à la protection des données à caractère personnel.")}
      </p>
    </Section>
    <Section title={t("Sécurité")}>
      <p>
        {t("Les échanges sont chiffrés, les mots de passe ne sont jamais lisibles et les QR codes sont chiffrés. Aucun système n'est parfait : si vous voyez un problème,")}{" "}<TextLink to="/contact">{t("prévenez-nous")}</TextLink>.
      </p>
    </Section>
    <Section title={t("Mineurs")}>
      <p>{t("Organiser un événement est réservé aux personnes de 18 ans et plus. Un mineur doit demander l'accord d'un parent pour créer un compte.")}</p>
    </Section>
  </>
);

const LEGAL_PAGES = {
  "mentions-legales": { title: t("Mentions légales"), Content: MentionsContent },
  cgu: { title: t("Conditions d'utilisation"), Content: CguContent },
  confidentialite: { title: t("Politique de confidentialité"), Content: PrivacyContent },
  contact: { title: t("Nous contacter"), Content: ContactContent, noDate: true },
  "a-propos": { title: t("À propos de QR-Event"), Content: AboutContent, noDate: true },
};

const LegalPage = ({ page }) => {
  const { title, Content, noDate } = LEGAL_PAGES[page];
  return (
    <MainLayout title={title}>
      <article className="mx-auto max-w-3xl">
        <h1 className="page-title">{title}</h1>
        {!noDate && <p className="mt-1 text-sm text-ink-500">{t("Dernière mise à jour :")}{" "}{SITE.lastUpdate}</p>}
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
