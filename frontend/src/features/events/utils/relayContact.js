/**
 * Événement relayé : que fait « Je suis intéressé(e) » ?
 *  1. WhatsApp de l'organisateur connu → message prérempli envoyé par la personne elle-même ;
 *  2. sinon e-mail de l'organisateur (vérifié, jamais montré) → QR-Event lui écrit au nom de la personne ;
 *  3. sinon → l'annonce d'origine (ou la page où l'information a été trouvée).
 */
import { formatEventLongDate } from "./eventFormat";
import { t } from "@/i18n";

const digits = (v) => String(v || "").replace(/\D/g, "");

/** Message WhatsApp personnalisé : événement, date, lien QR-Event, prénom si connu. */
export const whatsappInterestMessage = (event, { userName, pageUrl } = {}) => {
  const name = event.name || event.title || t("votre événement");
  const long = event.startDate || event.date ? formatEventLongDate(event) : "";
  const date = long ? long.charAt(0).toLowerCase() + long.slice(1) : "";
  const lines = [
    t("Bonjour,"),
    t("J'ai vu votre événement « {0} »{1} sur QR-Event et je suis intéressé(e).", name, date ? ` (${date})` : ""),
    t("Pouvez-vous m'en dire plus (billets, programme, lieu) ?"),
    userName ? `Merci, ${String(userName).trim().split(/\s+/)[0]}` : t("Merci"),
  ];
  if (pageUrl) lines.push("", pageUrl);
  return lines.join("\n");
};

/**
 * @returns {{ kind: "whatsapp"|"email"|"link", url: string|null }}
 */
export const relayContactOf = (event, { userName, pageUrl = typeof window !== "undefined" ? window.location.href : "" } = {}) => {
  const wa = digits(event.externalOrganizer?.whatsapp);
  if (wa.length >= 8) {
    return { kind: "whatsapp", url: `https://wa.me/${wa}?text=${encodeURIComponent(whatsappInterestMessage(event, { userName, pageUrl }))}` };
  }
  if (event.canEmailOrganizer) return { kind: "email", url: null };
  return { kind: "link", url: event.externalUrl || event.sourceUrl || null };
};

/** Ni nom ni numéro : on ne sait pas qui organise l'événement relayé. */
export const isOrganizerUnknown = (event) =>
  Boolean(event.relayed) && !event.externalOrganizer?.name && digits(event.externalOrganizer?.whatsapp).length < 8;

/** Nom de l'organisateur à afficher. Événement relayé : jamais le compte QR-Event qui l'a publié. */
export const organizerLabel = (event) => {
  if (event.relayed) {
    if (event.externalOrganizer?.name) return event.externalOrganizer.name;
    return isOrganizerUnknown(event) ? t("Organisateur (inconnu)") : t("Organisateur (nom non précisé)");
  }
  return event.organizer?.nom || event.organizer?.name || t("Organisateur");
};
