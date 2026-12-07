import { describe, expect, test } from "vitest";
import { firstNameOf, salutationFor, todayLabel } from "./greeting";

describe("salutation d'accueil", () => {
  test("Bonjour le jour, Bonsoir à partir de 18 h", () => {
    expect(salutationFor(new Date(2026, 11, 7, 9))).toBe("Bonjour");
    expect(salutationFor(new Date(2026, 11, 7, 17, 59))).toBe("Bonjour");
    expect(salutationFor(new Date(2026, 11, 7, 18))).toBe("Bonsoir");
    expect(salutationFor(new Date(2026, 11, 8, 1))).toBe("Bonsoir");
  });

  test("prénom correctement écrit, prénoms composés compris", () => {
    expect(firstNameOf({ nom: "QREVENT" })).toBe("Qrevent");
    expect(firstNameOf({ nom: "  jean-PAUL mbarga " })).toBe("Jean-Paul");
    expect(firstNameOf({ name: "élodie" })).toBe("Élodie");
    expect(firstNameOf({})).toBe("");
    expect(firstNameOf(null)).toBe("");
  });

  test("date du jour avec majuscule", () => {
    expect(todayLabel(new Date(2026, 11, 7))).toBe("Lundi 7 décembre");
  });
});
