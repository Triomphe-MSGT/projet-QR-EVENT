import { describe, test, expect } from "vitest";
import { filterByPeriod, getUpcomingEvents, getEventInitial, getEventPlace } from "./eventFilters";

// « Maintenant » fixé : mercredi 15 janvier 2031, 10 h
const NOW = new Date(2031, 0, 15, 10, 0);
const ev = (id, y, m, d, extra = {}) => ({ _id: id, name: id, startDate: new Date(y, m, d, 18).toISOString(), ...extra });

describe("getUpcomingEvents", () => {
  test("exclut le passé, garde aujourd'hui et trie par date", () => {
    const list = [ev("demain", 2031, 0, 16), ev("hier", 2031, 0, 14), ev("ajd", 2031, 0, 15)];
    expect(getUpcomingEvents(list, { now: NOW }).map((e) => e._id)).toEqual(["ajd", "demain"]);
  });

  test("filtre par catégorie et accepte le champ « date » en repli", () => {
    const list = [
      ev("a", 2031, 0, 20, { category: { name: "Sport" } }),
      { _id: "b", date: new Date(2031, 0, 21).toISOString(), category: { name: "Culture" } },
    ];
    expect(getUpcomingEvents(list, { category: "Culture", now: NOW }).map((e) => e._id)).toEqual(["b"]);
  });

  test("renvoie une liste vide si les données ne sont pas encore chargées", () => {
    expect(getUpcomingEvents(undefined, { now: NOW })).toEqual([]);
  });
});

describe("filterByPeriod", () => {
  const list = [ev("ajd", 2031, 0, 15), ev("demain", 2031, 0, 16), ev("j+5", 2031, 0, 20), ev("j+20", 2031, 1, 4), ev("j+40", 2031, 1, 24)];
  const ids = (period) => filterByPeriod(list, period, NOW).map((e) => e._id);

  test.each([
    ["today", ["ajd"]],
    ["tomorrow", ["demain"]],
    ["week", ["ajd", "demain", "j+5"]],
    ["month", ["ajd", "demain", "j+5", "j+20"]],
  ])("période %s", (period, expected) => {
    expect(ids(period)).toEqual(expected);
  });

  test("sans période, la liste est renvoyée telle quelle", () => {
    expect(filterByPeriod(list, null, NOW)).toBe(list);
  });
});

describe("aides d'affichage", () => {
  test("initiale et lieu par défaut", () => {
    expect(getEventInitial({ name: "festival" })).toBe("F");
    expect(getEventInitial({}, "?")).toBe("?");
    expect(getEventPlace({})).toBe("Lieu à confirmer");
  });
});
