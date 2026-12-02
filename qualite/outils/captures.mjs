#!/usr/bin/env node
/**
 * Captures d'écran de la page d'accueil (ordinateur et mobile) d'une version
 * construite du frontend, avec le même réseau simulé que les tests Playwright.
 * Usage : node captures.mjs <dossier_frontend> <dossier_sortie> <port>
 */
import { createRequire } from "module";
import { spawn } from "child_process";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const [frontDir, outDir, port = "4180"] = process.argv.slice(2);
const here = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND = path.resolve(here, "../../frontend");
const { chromium } = createRequire(path.join(FRONTEND, "package.json"))("@playwright/test");
const { mockNetwork } = await import(path.join(FRONTEND, "e2e/fixtures.js"));

fs.mkdirSync(outDir, { recursive: true });
const server = spawn(path.join(FRONTEND, "node_modules/.bin/vite"), ["preview", "--port", port, "--strictPort"], { cwd: path.resolve(frontDir), stdio: "ignore" });
const url = `http://localhost:${port}/`;
for (let i = 0; i < 60; i++) {
  try { await fetch(url); break; } catch { await new Promise((r) => setTimeout(r, 500)); }
}

const browser = await chromium.launch();
const shots = [
  { name: "accueil-ordinateur.png", viewport: { width: 1366, height: 900 }, isMobile: false },
  { name: "accueil-mobile.png", viewport: { width: 390, height: 844 }, isMobile: true },
];
for (const s of shots) {
  const page = await browser.newPage({ viewport: s.viewport, isMobile: s.isMobile, hasTouch: s.isMobile, deviceScaleFactor: 1 });
  await mockNetwork(page);
  await page.goto(url);
  // attendre la fin de l'écran de démarrage et l'affichage des événements simulés
  await page.getByRole("heading", { level: 3, name: "Concert du jour" }).first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(1500); // fin des animations d'apparition
  await page.screenshot({ path: path.join(outDir, s.name), fullPage: false });
  await page.close();
}
await browser.close();
server.kill();
console.log(`  -> captures dans ${outDir}`);
