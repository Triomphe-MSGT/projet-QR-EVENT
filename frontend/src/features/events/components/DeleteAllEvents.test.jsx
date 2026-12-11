import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import DeleteAllEvents from "./DeleteAllEvents";
import { bulkDeleteEvents, previewBulkDelete } from "@/services/eventService";

vi.mock("@/services/eventService", () => ({ previewBulkDelete: vi.fn(), bulkDeleteEvents: vi.fn() }));

const open = () => {
  render(<QueryClientProvider client={new QueryClient()}><DeleteAllEvents scope="mine" /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Supprimer tous mes événements" }));
};

describe("DeleteAllEvents", () => {
  beforeEach(() => vi.clearAllMocks());

  test("exige le mot SUPPRIMER, puis affiche le résultat", async () => {
    previewBulkDelete.mockResolvedValue({ deletable: 2, keptPaid: 1, keptExpired: 0 });
    bulkDeleteEvents.mockResolvedValue({ deleted: 2, failed: 0, keptPaid: 1, keptExpired: 0 });
    open();
    expect(await screen.findByText("2 événements à supprimer")).toBeInTheDocument();
    const submit = screen.getByRole("button", { name: "Supprimer définitivement" });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/SUPPRIMER/), { target: { value: "supprimer" } });
    expect(submit).toBeEnabled();
    fireEvent.click(submit);
    expect(await screen.findByText("2 événements supprimés.")).toBeInTheDocument();
    expect(bulkDeleteEvents).toHaveBeenCalledWith({ scope: "mine", confirm: "SUPPRIMER" });
  });

  test("rien à supprimer : bouton bloqué", async () => {
    previewBulkDelete.mockResolvedValue({ deletable: 0, keptPaid: 0, keptExpired: 3 });
    open();
    expect(await screen.findByText("Aucun événement à supprimer.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Supprimer définitivement" })).toBeDisabled();
  });
});
