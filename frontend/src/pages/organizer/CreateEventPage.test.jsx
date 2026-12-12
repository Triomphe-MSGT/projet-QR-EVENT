/**
 * Création d'un événement public ou privé : choix de la visibilité, messages d'erreur,
 * puis fenêtre de confirmation avec le lien à partager.
 */
import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CreateEventPage from "./CreateEventPage";

const createMutate = vi.fn();
vi.mock("@/hooks/useEvents", () => ({
  useCreateEvent: () => ({ mutate: createMutate, isPending: false }),
  useUpdateEvent: () => ({ mutate: vi.fn(), isPending: false }),
  useEventDetails: () => ({ data: undefined, isLoading: false }),
}));
vi.mock("@/hooks/useCategories", () => ({ useCategories: () => ({ data: [{ _id: "c1", name: "Musique", icon: "Music" }] }) }));
vi.mock("@/hooks/useCities", () => ({ useCities: () => ({ data: [] }) }));
vi.mock("@/hooks/useUserProfile", () => ({ useUserProfile: () => ({ data: { phone: "690123456" } }) }));
vi.mock("@/services/paymentService", () => ({ getPaymentOptions: async () => ({ whatsapp: true, online: false }) }));
vi.mock("@/components/layout/MainLayout", () => ({ default: ({ children }) => <div>{children}</div> }));

const renderPage = (search = "") =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[`/createevent${search}`]}>
        <CreateEventPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const inFuture = () => {
  const d = new Date(Date.now() + 10 * 864e5);
  return d.toISOString().slice(0, 10);
};

beforeEach(() => {
  createMutate.mockReset();
});

// Grand formulaire : lent à dessiner dans jsdom quand la machine est chargée
vi.setConfig({ testTimeout: 20000 });

describe("Création d'événement", () => {
  test("public par défaut ; choisir « Privé » change le bouton d'envoi", () => {
    renderPage();
    expect(screen.getByRole("button", { name: "Publier l'événement" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: /Privé/ }));
    expect(screen.getByRole("button", { name: "Créer l'événement privé" })).toBeInTheDocument();
  });

  test("le lien ?visibility=private présélectionne « Privé »", () => {
    renderPage("?visibility=private");
    expect(screen.getByRole("radio", { name: /Privé/ })).toBeChecked();
  });

  test("un envoi incomplet affiche les erreurs sans appeler l'API", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Publier l'événement" }));
    expect(screen.getByText("Donnez un nom à l'événement.")).toBeInTheDocument();
    expect(screen.getByText("Choisissez une catégorie.")).toBeInTheDocument();
    expect(createMutate).not.toHaveBeenCalled();
  });

  test("après création d'un événement privé, le lien d'invitation est proposé", () => {
    createMutate.mockImplementation((formData, callbacks) => callbacks.onSuccess({ _id: "e-42" }));
    renderPage("?visibility=private");
    fill("Nom de l'événement *", "Soirée de l'équipe");
    fill("Description *", "Repas et remise des prix pour toute l'équipe.");
    fill("Date *", inFuture());
    fill("Ville *", "Douala");
    // Catégorie : Select shadcn/ui (Radix) piloté au clavier
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Catégorie *" }), { key: "Enter" });
    fireEvent.click(screen.getByRole("option", { name: "Musique" }));
    fireEvent.click(screen.getByRole("button", { name: "Créer l'événement privé" }));

    const sent = createMutate.mock.calls[0][0];
    expect(sent.get("visibility")).toBe("private");
    const dialog = screen.getByRole("dialog", { name: "Événement privé créé" });
    expect(within(dialog).getByLabelText("Lien de l'événement")).toHaveValue(`${window.location.origin}/events/e-42`);
    expect(within(dialog).getByText("Lien d'invitation")).toBeInTheDocument();
  });

  test("événement payant : WhatsApp par défaut, numéro du profil prérempli, paiement en ligne pas encore disponible", async () => {
    renderPage();
    fill("Prix (F CFA)", "5000");
    expect(screen.getByRole("radio", { name: /Via WhatsApp/ })).toBeChecked();
    expect(screen.getByLabelText("Votre numéro WhatsApp")).toHaveValue("690123456");
    expect(await screen.findByText(/Bientôt disponible/)).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /En ligne, automatique/ })).toBeDisabled();
  });
});
