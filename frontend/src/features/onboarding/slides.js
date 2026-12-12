import { Compass, QrCode, ScanLine, Smartphone } from "lucide-react";
import { t } from "@/i18n";

/**
 * Écrans de présentation affichés au premier lancement de l'application.
 * `photo` : image plein écran de vraies personnes, dans public/onboarding/ (voir le README du dossier).
 * Sans photo, l'écran garde le fond dégradé de la marque.
 */
export const SLIDES = [
  {
    photo: "/onboarding/slide-1.jpg",
    icon: Compass,
    title: t("Toutes les sorties du Cameroun"),
    text: t("Concerts, festivals, conférences, hackathons : trouvez en quelques secondes ce qui se passe près de chez vous."),
  },
  {
    photo: "/onboarding/slide-2.jpg",
    icon: Smartphone,
    title: t("Payez par Mobile Money"),
    text: t("Réglez vos billets avec Orange Money ou MTN Mobile Money, directement depuis votre téléphone."),
  },
  {
    photo: "/onboarding/slide-3.jpg",
    icon: QrCode,
    title: t("Votre billet, c'est un QR code"),
    text: t("Il arrive aussitôt dans l'application. À l'entrée, il suffit de le montrer : rien à imprimer."),
  },
  {
    photo: "/onboarding/slide-4.jpg",
    icon: ScanLine,
    title: t("Vous organisez ? Tout est prêt"),
    text: t("Publiez votre événement, suivez vos ventes et scannez les billets à l'entrée avec votre téléphone."),
  },
];
