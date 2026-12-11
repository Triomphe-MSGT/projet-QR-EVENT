import { describe, test, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import authReducer from "@/slices/authSlice";
import api from "@/slices/axiosInstance";
import LegalPage from "./LegalPage";

vi.mock("../../components/layout/MainLayout", () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock("@/slices/axiosInstance", () => ({ default: { post: vi.fn() } }));

const show = (page) =>
  render(
    <Provider store={configureStore({ reducer: { auth: authReducer }, preloadedState: { auth: { user: { nom: "Awa", email: "awa@test.cm" }, token: "t" } } })}>
      <QueryClientProvider client={new QueryClient()}><MemoryRouter><LegalPage page={page} /></MemoryRouter></QueryClientProvider>
    </Provider>
  );

describe("pages légales", () => {
  test.each([
    ["mentions-legales", "Mentions légales"],
    ["cgu", "Conditions d'utilisation"],
    ["confidentialite", "Politique de confidentialité"],
    ["a-propos", "À propos de QR-Event"],
    ["contact", "Nous contacter"],
  ])("%s s'affiche, sans emplacement « [ ] » oublié", (page, title) => {
    const { container } = show(page);
    expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\[/);
  });

  test("contact : nom et e-mail préremplis, message envoyé", async () => {
    api.post.mockResolvedValue({});
    show("contact");
    expect(screen.getByLabelText("Votre e-mail")).toHaveValue("awa@test.cm");
    fireEvent.change(screen.getByLabelText("Votre message"), { target: { value: "Je ne trouve pas mon billet." } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer le message" }));
    expect(await screen.findByText("Message envoyé")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/contact", expect.objectContaining({ name: "Awa", subject: "autre", message: "Je ne trouve pas mon billet." }));
  });
});
