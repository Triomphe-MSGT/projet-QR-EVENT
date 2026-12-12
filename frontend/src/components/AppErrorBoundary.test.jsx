import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("../app/staleBuild", async (importOriginal) => ({ ...(await importOriginal()), reloadOnceForUpdate: vi.fn(() => true) }));
const { reloadOnceForUpdate, isStaleBuildError } = await import("../app/staleBuild");
const { default: AppErrorBoundary } = await import("./AppErrorBoundary");

const Boom = ({ message }) => {
  throw new Error(message);
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("filet de sécurité de l'application", () => {
  test("sans erreur : la page s'affiche normalement", () => {
    render(<AppErrorBoundary><p>Accueil</p></AppErrorBoundary>);
    expect(screen.getByText("Accueil")).toBeInTheDocument();
  });

  test("une erreur d'affichage montre un message et « Recharger », pas une page blanche", () => {
    render(<AppErrorBoundary><Boom message="undefined is not a function" /></AppErrorBoundary>);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("Une erreur est survenue")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Recharger" })).toBeInTheDocument();
    expect(reloadOnceForUpdate).not.toHaveBeenCalled();
  });

  test("un fichier d'une ancienne version introuvable : rechargement automatique", () => {
    render(<AppErrorBoundary><Boom message="Importing a module script failed." /></AppErrorBoundary>);
    expect(screen.getByText("Nouvelle version disponible")).toBeInTheDocument();
    expect(reloadOnceForUpdate).toHaveBeenCalledTimes(1);
  });

  test.each([
    "Failed to fetch dynamically imported module: https://x/assets/a.js",
    "Importing a module script failed.",
    "error loading dynamically imported module",
    "'text/html' is not a valid JavaScript MIME type.",
  ])("reconnaît l'erreur de chargement : %s", (message) => {
    expect(isStaleBuildError(new Error(message))).toBe(true);
  });

  test("une erreur ordinaire n'est pas prise pour une nouvelle version", () => {
    expect(isStaleBuildError(new Error("Cannot read properties of undefined"))).toBe(false);
  });
});
