import { describe, test, expect } from "vitest";
import { applyListFilters, countActiveFilters, readFilters } from "./listFilters";

const NOW = new Date(2026, 11, 1, 9, 0);
const day = (n) => new Date(2026, 11, 1 + n, 18, 0).toISOString();
const EVENTS = [
  { _id: "a", name: "Concert Makossa", city: "Douala", price: 5000, format: "Présentiel", category: { _id: "musique" }, startDate: day(0) },
  { _id: "b", name: "Atelier React", city: "Yaoundé", price: 0, format: "Présentiel", category: { _id: "tech" }, startDate: day(1) },
  { _id: "c", name: "Webinaire sécurité", city: "", price: 0, format: "En ligne", category: { _id: "tech" }, startDate: day(20) },
  { _id: "old", name: "Ancien", city: "Douala", price: 0, startDate: day(-3) },
];
const run = (query, opts) => applyListFilters(EVENTS, readFilters(new URLSearchParams(query)), { now: NOW, ...opts }).map((e) => e._id);

describe("Filtres d'Explorer", () => {
  test("sans filtre : événements à venir triés par date", () => expect(run("")).toEqual(["a", "b", "c"]));
  test("recherche texte insensible à la casse", () => expect(run("query=react")).toEqual(["b"]));
  test("« city » (accueil) et « cities » (filtres) sont équivalents", () => {
    expect(run("city=douala")).toEqual(["a"]);
    expect(run("cities=Douala,Yaoundé")).toEqual(["a", "b"]);
  });
  test("prix gratuit / payant", () => {
    expect(run("types=free")).toEqual(["b", "c"]);
    expect(run("types=paid")).toEqual(["a"]);
  });
  test("catégorie, format et période se combinent", () => {
    expect(run("categories=tech&formats=En ligne")).toEqual(["c"]);
    expect(run("date=tomorrow")).toEqual(["b"]);
  });
  test("catégorie par nom (route /categories/:name)", () => {
    const withNames = EVENTS.map((e) => ({ ...e, category: { ...e.category, name: e.category?._id } }));
    expect(applyListFilters(withNames, readFilters(new URLSearchParams("")), { now: NOW, categoryName: "tech" }).map((e) => e._id)).toEqual(["b", "c"]);
  });
  test("compte les filtres actifs (hors texte)", () => {
    expect(countActiveFilters(readFilters(new URLSearchParams("query=x&types=free&cities=A,B&date=week")))).toBe(4);
  });
});
