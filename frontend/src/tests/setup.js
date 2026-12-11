// Configuration commune des tests Vitest (référencée par vite.config.js).
// Ce fichier était déclaré dans la configuration mais absent du dépôt :
// la commande `npm test` échouait avant même d'exécuter un test.
import "@testing-library/jest-dom/vitest";

// Les tests vérifient les textes en français, la langue de référence (sinon jsdom, en anglais, choisirait l'anglais)
localStorage.setItem("qrevent.lang", "fr");
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

// jsdom ne fournit pas IntersectionObserver (utilisé par le composant Reveal) :
// on simule un élément immédiatement visible.
class IntersectionObserverMock {
  constructor(callback) {
    this.callback = callback;
  }
  observe(target) {
    this.callback([{ isIntersecting: true, target }]);
  }
  unobserve() {}
  disconnect() {}
}
globalThis.IntersectionObserver = IntersectionObserverMock;

// Fonctions du navigateur absentes de jsdom, utilisées par les composants Radix (shadcn/ui)
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub;
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => {};
Element.prototype.scrollIntoView ??= () => {};
