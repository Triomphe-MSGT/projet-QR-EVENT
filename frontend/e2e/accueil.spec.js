// Parcours utilisateur dans un vrai navigateur (Chromium), sur ordinateur et sur mobile.
import { test, expect } from "@playwright/test";
import { mockNetwork } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await mockNetwork(page);
});

const featured = (page) => page.locator("section", { has: page.getByRole("heading", { level: 2, name: "À la une" }) });

test.describe("ordinateur", () => {
  test.use({ viewport: { width: 1366, height: 900 } });

  test("affiche les événements à venir et masque les événements passés", async ({ page }) => {
    await page.goto("/");
    await expect(featured(page).getByRole("heading", { level: 3, name: "Festival Ngondo" })).toBeVisible();
    await expect(featured(page).getByRole("heading", { level: 3, name: "Concert du jour" })).toBeVisible();
    await expect(page.getByText("Événement passé")).toHaveCount(0);
  });

  test("la recherche ouvre Explorer filtré", async ({ page }) => {
    await page.goto("/");
    await page.getByPlaceholder("Rechercher un événement").fill("salon");
    await page.getByPlaceholder("Ville").fill("Yaoundé");
    await page.getByRole("button", { name: "Rechercher" }).click();
    await expect(page).toHaveURL(/\/events\?query=salon&city=Yaou/);
    await expect(page.getByText("1 résultat")).toBeVisible();
    await expect(page.getByRole("heading", { level: 3, name: "Salon de l'emploi" }).last()).toBeVisible();
  });

  test("le détail affiche la carte de réservation", async ({ page }) => {
    await page.goto("/events/e3");
    await expect(page.getByRole("heading", { level: 1, name: "Festival Ngondo" })).toBeVisible();
    const card = page.locator("aside");
    await expect(card.getByText("5 000 F")).toBeVisible();
    await expect(card.getByRole("button", { name: "Réserver" })).toBeVisible();
  });
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("barre d'onglets en bas et filtre « Aujourd'hui »", async ({ page }) => {
    await page.goto("/");
    const tabs = page.getByRole("navigation", { name: "Navigation principale" }).last();
    await expect(tabs.getByRole("link", { name: "Explorer" })).toBeVisible();
    await page.getByRole("button", { name: "Aujourd'hui" }).click();
    await expect(featured(page).getByRole("heading", { level: 3, name: "Salon de l'emploi" })).toHaveCount(0);
    await expect(featured(page).getByRole("heading", { level: 3, name: "Concert du jour" })).toBeVisible();
  });

  test("sur le détail, la réservation reste accessible en bas de l'écran", async ({ page }) => {
    await page.goto("/events/e2");
    const book = page.getByRole("button", { name: "Réserver" }).first();
    await expect(book).toBeInViewport();
    await book.click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("les filtres s'ouvrent dans un panneau et s'appliquent à l'URL", async ({ page }) => {
    await page.goto("/events");
    await page.getByRole("button", { name: "Filtres" }).click();
    const sheet = page.getByRole("dialog", { name: "Filtres" });
    await sheet.getByRole("button", { name: "Gratuit" }).click();
    await sheet.getByRole("button", { name: "Afficher les résultats" }).click();
    await expect(page).toHaveURL(/types=free/);
    await expect(page.getByText("1 résultat")).toBeVisible();
  });
});
