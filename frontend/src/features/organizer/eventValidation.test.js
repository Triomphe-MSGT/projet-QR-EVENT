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
  test("visibilité limitée à public / privé", () => {
    expect(check({ visibility: "secret" }).visibility).toBeDefined();
  });
  test("image : type et poids contrôlés", () => {
    expect(check({ image: { type: "application/pdf", size: 10 } }).image).toBeDefined();
    expect(check({ image: { type: "image/png", size: MAX_IMAGE_BYTES + 1 } }).image).toBeDefined();
    expect(check({ image: { type: "image/jpeg", size: 1000 } }).image).toBeUndefined();
  });
});

describe("Envoi à l'API", () => {
  test("les champs vides ne sont pas envoyés et un événement en ligne n'a pas d'adresse", () => {
    const data = toFormData({ ...valid, format: "En ligne", endDate: "", neighborhood: "Akwa" });
    expect(data.get("city")).toBeNull();
    expect(data.get("neighborhood")).toBeNull();
    expect(data.get("endDate")).toBeNull();
    expect(data.get("visibility")).toBe("public");
    expect(data.get("category")).toBe("c-culture");
  });
  test("lien de partage", () => {
    expect(eventShareUrl("e-9", "https://qrevent.cm")).toBe("https://qrevent.cm/events/e-9");
  });
});
