import { describe, test, expect } from "vitest";
import { validateEvent, eventShareUrl, MAX_IMAGE_BYTES } from "./eventValidation";
import { EMPTY_EVENT, toFormData } from "./useEventForm";

const NOW = new Date(2026, 11, 1, 10, 0);
const valid = {
  ...EMPTY_EVENT,
  name: "Festival Ngondo",
  category: "c-culture",
  description: "Le grand festival traditionnel au bord du Wouri.",
  startDate: "2026-12-20",
  city: "Douala",
  price: "3000",
  paymentMode: "whatsapp",
  whatsappNumber: "690123456",
};
const check = (patch, opts) => validateEvent({ ...valid, ...patch }, { now: NOW, ...opts });

describe("Validation du formulaire d'événement", () => {
  test("un formulaire complet est valide, public comme privé", () => {
    expect(check({})).toEqual({});
    expect(check({ visibility: "private" })).toEqual({});
  });
  test("nom, catégorie et description obligatoires, avec longueurs minimales", () => {
    const errors = check({ name: "Ab", category: "", description: "Trop court" });
    expect(Object.keys(errors).sort()).toEqual(["category", "description", "name"]);
  });
  test("date passée refusée à la création, acceptée si inchangée en modification", () => {
    expect(check({ startDate: "2026-11-30" }).startDate).toBeDefined();
    expect(check({ startDate: "2026-11-30" }, { originalStartDate: "2026-11-30" }).startDate).toBeUndefined();
  });
  test("la date de fin ne peut pas précéder le début", () => {
    expect(check({ endDate: "2026-12-19" }).endDate).toBeDefined();
    expect(check({ endDate: "2026-12-21" }).endDate).toBeUndefined();
  });
  test("la ville n'est exigée que pour un événement sur place", () => {
    expect(check({ city: "" }).city).toBeDefined();
    expect(check({ city: "", format: "En ligne" }).city).toBeUndefined();
  });
  test("prix entier et positif", () => {
    expect(check({ price: "-5" }).price).toBeDefined();
    expect(check({ price: "12.5" }).price).toBeDefined();
    expect(check({ price: "" }).price).toBeDefined();
    expect(check({ price: "0" }).price).toBeUndefined();
  });

  test("événement payant via WhatsApp : le numéro de l'organisateur est obligatoire", () => {
    expect(check({ whatsappNumber: "" }).whatsappNumber).toBeDefined();
    expect(check({ whatsappNumber: "12 34" }).whatsappNumber).toBeDefined();
    expect(check({ whatsappNumber: "+237 6 90 12 34 56" }).whatsappNumber).toBeUndefined();
    // Gratuit, ou paiement en ligne : pas de numéro demandé
    expect(check({ price: "0", whatsappNumber: "" }).whatsappNumber).toBeUndefined();
    expect(check({ paymentMode: "online", whatsappNumber: "" }).whatsappNumber).toBeUndefined();
  });
  test("visibilité limitée à public / privé", () => {
    expect(check({ visibility: "secret" }).visibility).toBeDefined();
  });
  test("image : type et poids contrôlés", () => {
    expect(check({ image: { type: "application/pdf", size: 10 } }).image).toBeDefined();
    expect(check({ image: { type: "image/png", size: MAX_IMAGE_BYTES + 1 } }).image).toBeDefined();
    expect(check({ image: { type: "image/jpeg", size: 1000 } }).image).toBeUndefined();
  });
});

describe("Événements en ligne, places et privé", () => {
  test("en ligne : lien obligatoire, sauf « Je l'ajouterai plus tard », et heure de début", () => {
    const online = { format: "En ligne", city: "", time: "10:00" };
    expect(check(online).onlineLink).toBeDefined();
    expect(check({ ...online, onlineLink: "pas un lien" }).onlineLink).toBeDefined();
    expect(check({ ...online, onlineLink: "zoom.us/j/123" }).onlineLink).toBeUndefined();
    expect(check({ ...online, linkLater: true }).onlineLink).toBeUndefined();
    expect(check({ ...online, time: "", linkLater: true }).time).toBeDefined();
  });
  test("hybride : ville ET lien", () => {
    const errors = check({ format: "Hybride", city: "", time: "10:00" });
    expect(errors.city).toBeDefined();
    expect(errors.onlineLink).toBeDefined();
  });
  test("nombre de places : entier positif ou vide", () => {
    expect(check({ capacity: "0" }).capacity).toBeDefined();
    expect(check({ capacity: "2.5" }).capacity).toBeDefined();
    expect(check({ capacity: "150" }).capacity).toBeUndefined();
    expect(check({ capacity: "" }).capacity).toBeUndefined();
  });
});

describe("Envoi à l'API", () => {
  test("un événement en ligne n'a ni adresse ni QR ; les champs effaçables sont envoyés vides", () => {
    const data = toFormData({ ...valid, format: "En ligne", endDate: "", neighborhood: "Akwa", onlineLink: "https://zoom.us/j/1" });
    expect(data.get("city")).toBeNull();
    expect(data.get("neighborhood")).toBe("");
    expect(data.get("endDate")).toBe("");
    expect(data.get("qrOption")).toBe("false");
    expect(data.get("onlineLink")).toBe("https://zoom.us/j/1");
    expect(data.get("linkLater")).toBeNull();
    expect(data.get("visibility")).toBe("public");
    expect(data.get("category")).toBe("c-culture");
  });
  test("sur place : aucun lien de connexion envoyé", () => {
    const data = toFormData({ ...valid, onlineLink: "https://zoom.us/j/1" });
    expect(data.get("onlineLink")).toBe("");
  });
  test("lien de partage : public, puis privé avec son code secret", () => {
    expect(eventShareUrl("e-9", "https://qrevent.cm")).toBe("https://qrevent.cm/events/e-9");
    expect(eventShareUrl({ id: "e-9", slug: "concert-jazz-douala" }, "https://qrevent.cm")).toBe("https://qrevent.cm/events/concert-jazz-douala");
    expect(eventShareUrl({ id: "e-9", visibility: "private", inviteToken: "Ab_9" }, "https://qrevent.cm")).toBe("https://qrevent.cm/events/e-9?k=Ab_9");
  });
});
