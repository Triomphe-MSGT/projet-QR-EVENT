import { describe, test, expect, vi, afterEach } from "vitest";
import { t, lang, LOCALE } from "./index";
import en from "./en";

// Textes identiques en anglais : pas besoin de les écrire dans en.js
const SAME_IN_ENGLISH = new Set([
  "0 F",
  "6XX XX XX XX",
  "Administration",
  "Akwa",
  "Art",
  "BRAVE_SEARCH_API_KEY",
  "Business",
  "Code",
  "Date",
  "Date *",
  "Description",
  "Description *",
  "Douala",
  "Email",
  "Format",
  "GEMINI_API_KEY",
  "Image",
  "Invitation",
  "Jean Mbarga, 690 12 34 56\nMarie Ngo, marie@gmail.com, +1",
  "MTN Mobile Money",
  "Notifications",
  "OK",
  "Orange Money",
  "Participant",
  "Participants",
  "Photo",
  "Public",
  "QR-Event",
  "Shopping",
  "Sport",
  "WhatsApp",
  "{0} F",
]);

/** Tous les t("…") écrits dans le code de l'application. */
const sources = import.meta.glob(["../**/*.{js,jsx}", "!../**/*.test.{js,jsx}", "!./**"], { query: "?raw", import: "default", eager: true });
const usedKeys = new Set();
for (const code of Object.values(sources)) {
  for (const [, raw] of code.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) usedKeys.add(JSON.parse(`"${raw}"`));
}

describe("langues", () => {
  afterEach(() => {
    localStorage.setItem("qrevent.lang", "fr");
    vi.resetModules();
  });

  test("français par défaut : le texte est rendu tel quel, avec ses variables", () => {
    expect(lang).toBe("fr");
    expect(LOCALE).toBe("fr-FR");
    expect(t("Explorer")).toBe("Explorer");
    expect(t("Plus que {0} place{1}", 3, "s")).toBe("Plus que 3 places");
    expect(t("Texte inconnu")).toBe("Texte inconnu");
  });

  test("anglais : traduction, variables, dates et attribut lang de la page", async () => {
    localStorage.setItem("qrevent.lang", "en");
    vi.resetModules();
    const i18n = await import("./index");
    await i18n.i18nReady;
    expect(i18n.lang).toBe("en");
    expect(i18n.LOCALE).toBe("en-GB");
    expect(document.documentElement.lang).toBe("en");
    expect(i18n.t("Explorer")).toBe("Explore");
    expect(i18n.t("Plus que {0} place{1}", 1, "")).toBe("Only 1 place left");
    expect(i18n.t("Texte sans traduction")).toBe("Texte sans traduction");
  });

  test("chaque texte de l'application a sa traduction anglaise", () => {
    expect(usedKeys.size).toBeGreaterThan(1000);
    const missing = [...usedKeys].filter((k) => !(k in en) && !SAME_IN_ENGLISH.has(k));
    expect(missing).toEqual([]);
  });

  test("le dictionnaire ne garde pas de traductions inutilisées", () => {
    expect(Object.keys(en).filter((k) => !usedKeys.has(k))).toEqual([]);
  });

  test("les variables {0}, {1}… de chaque traduction existent dans le texte français", () => {
    const vars = (s) => new Set(s.match(/\{\d+\}/g) || []);
    const wrong = Object.entries(en).filter(([fr, english]) => [...vars(english)].some((v) => !vars(fr).has(v)));
    expect(wrong).toEqual([]);
  });
});
