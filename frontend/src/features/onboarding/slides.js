import { Compass, QrCode, ScanLine, Smartphone } from "lucide-react";

/** Écrans de présentation affichés au premier lancement de l'application. */
export const SLIDES = [
  {
    icon: Compass,
    title: "Toutes les sorties du Cameroun",
    text: "Concerts, festivals, conférences, hackathons : trouvez en quelques secondes ce qui se passe près de chez vous.",
  },
  {
    icon: Smartphone,
    title: "Payez par Mobile Money",
    text: "Réglez vos billets avec Orange Money ou MTN Mobile Money, directement depuis votre téléphone.",
  },
  {
    icon: QrCode,
    title: "Votre billet, c'est un QR code",
    text: "Il arrive aussitôt dans l'application. À l'entrée, il suffit de le montrer : rien à imprimer.",
  },
  {
    icon: ScanLine,
    title: "Vous organisez ? Tout est prêt",
    text: "Publiez votre événement, suivez vos ventes et scannez les billets à l'entrée avec votre téléphone.",
  },
];
