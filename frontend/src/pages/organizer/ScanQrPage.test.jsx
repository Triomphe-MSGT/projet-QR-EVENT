/**
 * Page de scan des billets : un organisateur sans événement doit pouvoir
 * aller créer son premier événement.
 */
import { describe, test, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import ScanQrPage from "./ScanQrPage";

vi.mock("../../hooks/useUserProfile", () => ({
  useUserProfile: () => ({ data: { role: "Organisateur" }, isLoading: false }),
}));
vi.mock("../../hooks/useEvents", () => ({
  useMyOrganizedEvents: () => ({ data: [], isLoading: false }),
  useEvents: () => ({ data: [], isLoading: false }),
}));
vi.mock("../../components/layout/MainLayout", () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock("../../features/events/components/QrScanner", () => ({ default: () => <div>scanner</div> }));

describe("ScanQrPage", () => {
  test("« Créer un événement » mène au formulaire de création", () => {
    render(
      <MemoryRouter initialEntries={["/scan"]}>
        <Routes>
          <Route path="/scan" element={<ScanQrPage />} />
          <Route path="/createevent" element={<p>Formulaire de création</p>} />
        </Routes>
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole("button", { name: /Créer un événement/ }));
    expect(screen.getByText("Formulaire de création")).toBeInTheDocument();
  });
});
