import { describe, expect, test } from "vitest";
import { isOrganizerUnknown, organizerLabel, relayContactOf, whatsappInterestMessage } from "./relayContact";

const base = { name: "Nuit du jazz", startDate: "2027-01-15T19:00:00.000Z", relayed: true, externalUrl: "https://exemple.cm/jazz", sourceUrl: "https://agenda.cm" };

describe("relayContactOf", () => {
  test("WhatsApp d'abord, avec un message personnalisé", () => {
    const c = relayContactOf({ ...base, externalOrganizer: { whatsapp: "237 690 00 00 00" }, canEmailOrganizer: true }, { userName: "Awa Ngono", pageUrl: "https://qr.cm/events/1" });
    expect(c.kind).toBe("whatsapp");
    expect(c.url.startsWith("https://wa.me/237690000000?text=")).toBe(true);
    const text = decodeURIComponent(c.url.split("text=")[1]);
    expect(text).toContain("« Nuit du jazz »");
    expect(text).toContain("Merci, Awa");
    expect(text).toContain("https://qr.cm/events/1");
  });

  test("sinon e-mail, sans exposer l'adresse", () => {
    expect(relayContactOf({ ...base, canEmailOrganizer: true }, { pageUrl: "" })).toEqual({ kind: "email", url: null });
  });

  test("sinon l'annonce, puis la source", () => {
    expect(relayContactOf(base, { pageUrl: "" })).toEqual({ kind: "link", url: "https://exemple.cm/jazz" });
    expect(relayContactOf({ ...base, externalUrl: "" }, { pageUrl: "" })).toEqual({ kind: "link", url: "https://agenda.cm" });
  });

  test("message sans prénom ni lien", () => {
    const m = whatsappInterestMessage({ name: "Atelier" }, {});
    expect(m).toContain("« Atelier »");
    expect(m.endsWith("Merci")).toBe(true);
  });
});

describe("organizerLabel", () => {
  test("relayé : nom connu, numéro seul, rien ; jamais le compte qui a publié", () => {
    const relayed = { ...base, organizer: { nom: "Admin" } };
    expect(organizerLabel({ ...relayed, externalOrganizer: { name: "Association Arts" } })).toBe("Association Arts");
    expect(organizerLabel({ ...relayed, externalOrganizer: { name: null, whatsapp: "237690000000" } })).toBe("Organisateur (nom non précisé)");
    expect(organizerLabel(relayed)).toBe("Organisateur (inconnu)");
    expect(isOrganizerUnknown(relayed)).toBe(true);
    expect(organizerLabel({ organizer: { nom: "Awa" } })).toBe("Awa");
  });
});
