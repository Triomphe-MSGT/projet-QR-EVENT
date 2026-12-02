// Tests de bout en bout (Playwright) : l'application construite est servie par
// `vite preview` ; les appels au backend et à DEV.to sont simulés dans les tests,
// ce qui rend les résultats identiques sur toutes les machines.
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  reporter: [["list"], ["json", { outputFile: process.env.PW_JSON || "playwright-report/resultats.json" }]],
  use: { baseURL: "http://localhost:4173", trace: "off" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npx vite preview --port 4173 --strictPort",
    url: "http://localhost:4173",
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
