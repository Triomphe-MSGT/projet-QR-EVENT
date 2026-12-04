import { describe, test, expect } from "vitest";
import { formatPrice, getDateBadge, isEventPast, formatEventWhen, formatEventLongDate } from "./eventFormat";
import { validateParticipation } from "./participation";
import { canDelete } from "../../dashboard/utils/eventPermissions";
import { isStrongPassword } from "../../auth/password";

describe("Mise en forme des événements", () => {
  test("prix", () => {
    expect(formatPrice(0)).toBe("Gratuit");
    expect(formatPrice(undefined)).toBe("Gratuit");
    expect(formatPrice(5000)).toBe("5 000 F");
  });
  test("pastille de date", () => {
    expect(getDateBadge({ startDate: new Date(2026, 11, 14).toISOString() })).toEqual({ day: "14", month: "DÉC" });
  });
  test("date courte avec heure", () => {
    expect(formatEventWhen({ startDate: new Date(2026, 11, 14).toISOString(), time: "20:00" })).toMatch(/^Lun\. 14 déc\. · 20:00$/);
  });
  test("un événement est passé une fois son heure de début dépassée", () => {
    const event = { startDate: new Date(2026, 11, 1).toISOString(), time: "20:00" };
    expect(isEventPast(event, new Date(2026, 11, 1, 19, 59))).toBe(false);
    expect(isEventPast(event, new Date(2026, 11, 1, 20, 1))).toBe(true);
  });
});

describe("Règles métier", () => {
  test("formulaire d'inscription", () => {
    expect(validateParticipation({ fullName: "", profession: "", email: "x", gender: "" })).toEqual({
      fullName: "Le nom complet est requis.",
      profession: "Le métier est requis.",
      email: "L'adresse email est invalide.",
      gender: "Veuillez sélectionner votre sexe.",
    });
    expect(validateParticipation({ fullName: "A", profession: "B", email: "a@b.cm", gender: "Femme" })).toEqual({});
  });
  test("suppression : 24 h pour l'organisateur, toujours pour l'administrateur", () => {
    const now = Date.UTC(2026, 11, 2, 12);
    const recent = { _id: "x", createdAt: new Date(now - 23 * 36e5).toISOString() };
    const old = { _id: "y", createdAt: new Date(now - 25 * 36e5).toISOString() };
    expect(canDelete(recent, false, now)).toBe(true);
    expect(canDelete(old, false, now)).toBe(false);
    expect(canDelete(old, true, now)).toBe(true);
  });
  test("mot de passe robuste", () => {
    expect(isStrongPassword("Demo1234!")).toBe(true);
    expect(isStrongPassword("demo1234")).toBe(true);
    expect(isStrongPassword("12345678")).toBe(false);
    expect(isStrongPassword("motdepasse")).toBe(false);
    expect(isStrongPassword("abc123")).toBe(false);
  });
});

describe("Événements sur plusieurs jours", () => {
  const festival = { startDate: new Date(2026, 11, 20).toISOString(), endDate: new Date(2026, 11, 28).toISOString(), time: "11:30" };
  test("plage de dates courte et longue", () => {
    expect(formatEventWhen(festival)).toBe("20 – 28 déc.");
    expect(formatEventLongDate(festival)).toBe("Du dimanche 20 décembre au lundi 28 décembre 2026");
  });
  test("reste ouvert jusqu'au dernier jour", () => {
    expect(isEventPast(festival, new Date(2026, 11, 22, 18, 0))).toBe(false);
    expect(isEventPast(festival, new Date(2026, 11, 29, 0, 1))).toBe(true);
  });
  test("une date de fin identique au début reste un événement d'un jour", () => {
    const oneDay = { ...festival, endDate: festival.startDate };
    expect(formatEventWhen(oneDay)).toMatch(/^Dim\. 20 déc\. · 11:30$/);
  });
});
