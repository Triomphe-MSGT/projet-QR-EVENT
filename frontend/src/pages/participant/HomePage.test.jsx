/**
 * Accueil (refonte) : sections « À la une », « Prochainement », « Gratuits »,
 * recherche, catégories et filtre de période. Les hooks de données sont simulés.
 */
import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation, useParams } from "react-router-dom";
import HomePage from "./HomePage";
import { useEvents } from "../../hooks/useEvents";
import { useUserProfile } from "../../hooks/useUserProfile";
import { useCategories } from "../../hooks/useCategories";

vi.mock("../../hooks/useEvents", () => ({ useEvents: vi.fn() }));
vi.mock("../../hooks/useUserProfile", () => ({ useUserProfile: vi.fn() }));
vi.mock("../../hooks/useCategories", () => ({ useCategories: vi.fn() }));
vi.mock("react-redux", () => ({ useSelector: (selector) => selector({ auth: { token: "jeton" } }) }));
vi.mock("../../components/layout/MainLayout", () => ({ default: ({ children }) => <div>{children}</div> }));
// Boutons J'aime / Favori : testés à part (ils ont besoin de React Query et du routeur)
vi.mock("../../features/events/components/EventReactions", () => ({ SaveButton: () => null, LikeButton: () => null }));

const DAY = 24 * 60 * 60 * 1000;
const at = (days) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  return new Date(d.getTime() + days * DAY).toISOString();
};
const makeEvent = (id, name, days, extra = {}) => ({ _id: id, name, startDate: at(days), city: "Douala", price: 1000, category: { name: "Culture" }, ...extra });

const EventsPage = () => <p>Page liste{useLocation().search}</p>;
const EventDetail = () => <p>Page détail {useParams().id}</p>;

const renderHome = ({ events = [], user = { nom: "Awa Mbarga" }, categories = [], isLoading = false } = {}) => {
  useEvents.mockReturnValue({ data: events, isLoading });
  useUserProfile.mockReturnValue({ data: user });
  useCategories.mockReturnValue({ data: categories });
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/events/:id" element={<EventDetail />} />
      </Routes>
    </MemoryRouter>
  );
};
const section = (title) => screen.getByRole("heading", { level: 2, name: title }).closest("section");
const titlesIn = (el) => [...new Set(within(el).getAllByRole("heading", { level: 3 }).map((h) => h.textContent))];

beforeEach(() => vi.clearAllMocks());

describe("Accueil", () => {
  test("salue l'utilisateur par son prénom", () => {
    renderHome();
    expect(screen.getByText(/(Bonjour|Bonsoir), Awa/)).toBeInTheDocument();
  });

  test("« À la une » montre les 3 prochains événements, triés, sans les événements passés", () => {
    renderHome({ events: [makeEvent("e3", "C", 3), makeEvent("p", "Passé", -2), makeEvent("e1", "A", 1), makeEvent("e2", "B", 2), makeEvent("e4", "D", 4)] });
    expect(titlesIn(section("À la une"))).toEqual(["A", "B", "C"]);
    expect(screen.queryByText("Passé")).not.toBeInTheDocument();
  });

  test("« Prochainement » reprend les événements suivants", () => {
    renderHome({ events: [1, 2, 3, 4, 5].map((d) => makeEvent(`e${d}`, `E${d}`, d)) });
    expect(titlesIn(section("Prochainement"))).toEqual(["E4", "E5"]);
  });

  test("« Gratuits » ne liste que les événements à prix nul", () => {
    renderHome({ events: [makeEvent("a", "Payant", 1), makeEvent("b", "Libre", 2, { price: 0 })] });
    expect(titlesIn(section("Gratuits"))).toEqual(["Libre"]);
  });

  test("affiche le prix formaté ou « Gratuit »", () => {
    renderHome({ events: [makeEvent("a", "Concert", 1, { price: 5000 }), makeEvent("b", "Atelier", 2, { price: 0 })] });
    expect(screen.getAllByText("5 000 F").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Gratuit").length).toBeGreaterThan(0);
  });

  test("le filtre « Aujourd'hui » ne garde que les événements du jour", () => {
    renderHome({ events: [makeEvent("t", "Concert du jour", 0), makeEvent("s", "Salon", 4)] });
    fireEvent.click(screen.getByRole("button", { name: "Aujourd'hui" }));
    expect(titlesIn(section("À la une"))).toEqual(["Concert du jour"]);
    fireEvent.click(screen.getByRole("button", { name: "Tout" }));
    expect(titlesIn(section("À la une"))).toEqual(["Concert du jour", "Salon"]);
  });

  test("message d'attente quand aucune date ne correspond à la période", () => {
    renderHome({ events: [makeEvent("s", "Salon", 4)] });
    fireEvent.click(screen.getByRole("button", { name: "Demain" }));
    expect(screen.getByText("Aucun événement sur cette période")).toBeInTheDocument();
  });

  test("la recherche ouvre Explorer avec le texte et la ville", () => {
    renderHome();
    fireEvent.change(screen.getByPlaceholderText("Rechercher"), { target: { value: "jazz" } });
    fireEvent.change(screen.getByPlaceholderText("Ville"), { target: { value: "Douala" } });
    fireEvent.click(screen.getByRole("button", { name: "Rechercher" }));
    expect(screen.getByText("Page liste?query=jazz&city=Douala")).toBeInTheDocument();
  });

  test("toucher une catégorie ouvre Explorer filtré sur cette catégorie", () => {
    renderHome({ categories: [{ _id: "c-tech", name: "Technologie", icon: "Cpu" }] });
    fireEvent.click(screen.getByRole("button", { name: /Technologie/ }));
    expect(screen.getByText("Page liste?categories=c-tech")).toBeInTheDocument();
  });

  test("toucher une carte ouvre le détail de l'événement", () => {
    renderHome({ events: [makeEvent("e1", "Premier", 1), makeEvent("e2", "Second", 2)] });
    fireEvent.click(within(section("À la une")).getByRole("heading", { level: 3, name: "Second" }));
    expect(screen.getByText("Page détail e2")).toBeInTheDocument();
  });
});
