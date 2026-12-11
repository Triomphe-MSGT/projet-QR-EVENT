import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ReportEvent from "./ReportEvent";
import { reportEvent } from "@/services/trustService";

vi.mock("@/services/trustService", async (original) => ({ ...(await original()), reportEvent: vi.fn() }));

describe("ReportEvent", () => {
  beforeEach(() => localStorage.setItem("token", "t"));

  test("raison obligatoire, puis confirmation", async () => {
    reportEvent.mockResolvedValue({});
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><ReportEvent eventId="e1" inviteKey="K" /></MemoryRouter></QueryClientProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Signaler cet événement" }));
    const send = screen.getByRole("button", { name: "Envoyer le signalement" });
    expect(send).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Faux événement"));
    fireEvent.click(send);
    expect(await screen.findByRole("heading", { name: "Signalement envoyé" })).toBeInTheDocument();
    expect(reportEvent).toHaveBeenCalledWith({ eventId: "e1", reason: "fake", details: "", k: "K" });
  });
});
