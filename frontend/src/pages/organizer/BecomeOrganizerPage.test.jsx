import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "@/slices/authSlice";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import BecomeOrganizerPage from "./BecomeOrganizerPage";
import { confirmVerificationEmail, getMyVerification, resendVerificationCode } from "@/services/trustService";

vi.mock("@/components/layout/MainLayout", () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock("@/services/trustService", async (original) => ({
  ...(await original()),
  getMyVerification: vi.fn(),
  confirmVerificationEmail: vi.fn(),
  resendVerificationCode: vi.fn(),
}));

const rules = { enforced: false, fee: 0 };
const check = (extra) => ({ status: "confirm", email: "awa@test.cm", retryIn: 0, ...extra });
let store;
const renderPage = () => {
  store = configureStore({ reducer: { auth: authReducer }, preloadedState: { auth: { user: { nom: "Awa", role: "Participant" }, token: "t" } } });
  return render(<Provider store={store}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><BecomeOrganizerPage /></MemoryRouter></QueryClientProvider></Provider>);
};

describe("BecomeOrganizerPage : confirmation par e-mail", () => {
  beforeEach(() => vi.clearAllMocks());

  test("6 chiffres exigés, puis le compte devient organisateur", async () => {
    getMyVerification.mockResolvedValue({ rules, check: check() });
    confirmVerificationEmail.mockResolvedValue({ rules, check: check({ status: "accepted", role: "Organisateur" }) });
    renderPage();
    expect(await screen.findByText("awa@test.cm")).toBeInTheDocument();
    const send = screen.getByRole("button", { name: /Confirmer mon e-mail/ });
    fireEvent.change(screen.getByLabelText("Code reçu par e-mail"), { target: { value: "12345" } });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Code reçu par e-mail"), { target: { value: "123456" } });
    fireEvent.click(send);
    expect(await screen.findByText("Vous êtes organisateur")).toBeInTheDocument();
    expect(confirmVerificationEmail).toHaveBeenCalledWith("123456");
    expect(store.getState().auth.user.role).toBe("Organisateur");
  });

  test("renvoi bloqué pendant le délai, mauvais code expliqué", async () => {
    getMyVerification.mockResolvedValue({ rules, check: check({ retryIn: 42 }) });
    confirmVerificationEmail.mockRejectedValue({ response: { data: { error: "Code incorrect." } } });
    renderPage();
    const resend = await screen.findByRole("button", { name: /Renvoyer le code \(\d+ s\)/ });
    expect(resend).toBeDisabled();
    expect(resendVerificationCode).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Code reçu par e-mail"), { target: { value: "000000" } });
    fireEvent.click(screen.getByRole("button", { name: /Confirmer mon e-mail/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Code incorrect.");
  });
});
