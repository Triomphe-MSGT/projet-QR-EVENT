import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, fireEvent, act } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate, useSearchParams } from "react-router-dom";
import ScrollManager from "./ScrollManager";

const Page = ({ name }) => {
  const navigate = useNavigate();
  const [, setParams] = useSearchParams();
  return (
    <div>
      <p>{name}</p>
      <button type="button" onClick={() => navigate(name === "accueil" ? "/evenement" : "/accueil")}>suivant</button>
      <button type="button" onClick={() => navigate(-1)}>retour</button>
      <button type="button" onClick={() => setParams({ ville: "Douala" })}>filtrer</button>
      <button type="button" onClick={() => navigate("/evenement", { replace: true, state: { keepScroll: true } })}>adresse lisible</button>
    </div>
  );
};

const scrollTo = vi.fn();
const setScroll = (y) => {
  window.scrollY = y;
  fireEvent.scroll(window);
};

beforeEach(() => {
  scrollTo.mockReset().mockImplementation(({ top }) => { window.scrollY = top; });
  window.scrollTo = scrollTo;
  window.scrollY = 0;
});

const app = () =>
  render(
    <MemoryRouter initialEntries={["/accueil"]}>
      <ScrollManager />
      <Routes>
        <Route path="/accueil" element={<Page name="accueil" />} />
        <Route path="/evenement" element={<Page name="evenement" />} />
      </Routes>
    </MemoryRouter>
  );
const frame = () => act(() => new Promise((r) => requestAnimationFrame(r)));

describe("ScrollManager", () => {
  test("nouvelle page : en haut ; retour : à l'endroit où l'on était", async () => {
    const { getByText } = app();
    setScroll(800);
    await frame();
    fireEvent.click(getByText("suivant"));
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, left: 0, behavior: "instant" });

    setScroll(300);
    await frame();
    fireEvent.click(getByText("retour"));
    expect(getByText("accueil")).toBeTruthy();
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 800, left: 0, behavior: "instant" });
  });

  test("filtre sur la même page : la page ne bouge pas", async () => {
    const { getByText } = app();
    setScroll(500);
    scrollTo.mockClear();
    fireEvent.click(getByText("filtrer"));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  test("adresse remplacée sans changer de page (ancien lien → adresse lisible) : la page ne bouge pas", async () => {
    const { getByText } = app();
    setScroll(400);
    scrollTo.mockClear();
    fireEvent.click(getByText("adresse lisible"));
    expect(getByText("evenement")).toBeTruthy();
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
