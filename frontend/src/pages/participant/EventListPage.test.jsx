/**
 * Explorer : le fil (par défaut) ou la liste. Une recherche affiche toujours la liste,
 * le choix de l'utilisateur est mémorisé. Les hooks de données sont simulés.
 */
import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import EventListPage from "./EventListPage";
import { useInfiniteEvents } from "../../hooks/useEvents";

vi.mock("../../hooks/useEvents", () => ({ useInfiniteEvents: vi.fn() }));
vi.mock("../../hooks/useCategories", () => ({ useCategories: () => ({ data: [] }) }));
vi.mock("../../hooks/useCities", () => ({ useCities: () => ({ data: [] }) }));
vi.mock("../../components/layout/MainLayout", () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock("../../features/feed/FeedList", () => ({ default: () => <p>Le fil</p> }));
vi.mock("../../features/events/components/FilterSheet", () => ({ default: () => null }));
vi.mock("../../components/ui/EventTile", () => ({ default: ({ event }) => <p>{event.name}</p> }));

const VIEW_KEY = "qrevent.explore.view";
const renderExplore = (url = "/events") => {
  useInfiniteEvents.mockReturnValue({
    data: { pages: [{ items: [{ _id: "e1", name: "Concert" }], total: 1 }] },
    isLoading: false,
    isError: false,
  });
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/events" element={<EventListPage />} />
      </Routes>
    </MemoryRouter>
  );
};
const view = (name) => screen.getByRole("button", { name });

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.removeItem(VIEW_KEY);
});

describe("Explorer : fil ou liste", () => {
  test("le fil s'affiche par défaut, sans charger la liste", () => {
    renderExplore();
    expect(screen.getByText("Le fil")).toBeInTheDocument();
    expect(screen.queryByText("Concert")).not.toBeInTheDocument();
    expect(view("Fil")).toHaveAttribute("aria-pressed", "true");
    expect(useInfiniteEvents).toHaveBeenLastCalledWith(expect.any(Object), { enabled: false });
  });

  test("« Liste » affiche les résultats et le choix est mémorisé", () => {
    renderExplore();
    fireEvent.click(view("Liste"));
    expect(screen.getAllByText("Concert").length).toBeGreaterThan(0);
    expect(screen.queryByText("Le fil")).not.toBeInTheDocument();
    expect(localStorage.getItem(VIEW_KEY)).toBe("list");
  });

  test("la liste choisie précédemment est retrouvée", () => {
    localStorage.setItem(VIEW_KEY, "list");
    renderExplore();
    expect(screen.getAllByText("Concert").length).toBeGreaterThan(0);
  });

  test("une recherche dans l'adresse affiche la liste même si le fil est choisi", () => {
    renderExplore("/events?query=concert");
    expect(screen.getAllByText("Concert").length).toBeGreaterThan(0);
    expect(screen.queryByText("Le fil")).not.toBeInTheDocument();
  });

  test("« Fil » depuis une recherche efface la recherche et revient au fil", () => {
    renderExplore("/events?query=concert");
    fireEvent.click(view("Fil"));
    expect(screen.getByText("Le fil")).toBeInTheDocument();
  });

  test("la liste n'affiche ni nombre de résultats ni « Afficher plus », et finit par « Revenir au début »", () => {
    localStorage.setItem(VIEW_KEY, "list");
    renderExplore();
    expect(screen.queryByText(/résultat/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Afficher plus/)).not.toBeInTheDocument();
    expect(screen.queryByText(/restant/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Revenir au début" })).toBeInTheDocument();
  });

  test("la recherche agit pendant la frappe, sans « Entrée »", async () => {
    vi.useFakeTimers();
    try {
      renderExplore();
      fireEvent.change(screen.getByPlaceholderText("Rechercher un événement, une ville…"), { target: { value: "jazz" } });
      await act(async () => { await vi.advanceTimersByTimeAsync(350); });
      expect(useInfiniteEvents).toHaveBeenLastCalledWith(expect.objectContaining({ query: "jazz" }), { enabled: true });
      expect(screen.queryByText("Le fil")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  test("?vue=liste ouvre directement la liste", () => {
    renderExplore("/events?vue=liste");
    expect(screen.getAllByText("Concert").length).toBeGreaterThan(0);
    expect(screen.queryByText("Le fil")).not.toBeInTheDocument();
  });
});
