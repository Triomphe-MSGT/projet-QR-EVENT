import { describe, test, expect } from "vitest";
import { rowsToCandidates, EVENT_TEMPLATE_CSV } from "./importEvents";
import { parseCsv } from "../invitations/importGuests";

describe("Import d'événements à relayer", () => {
  test("le modèle CSV se relit sans perte", () => {
    const [c] = rowsToCandidates(parseCsv(EVENT_TEMPLATE_CSV));
    expect(c).toMatchObject({
      name: "Festival Ngondo",
      startDate: "20/12/2026",
      endDate: "22/12/2026",
      city: "Douala",
      venue: "Berges du Wouri",
      price: "Gratuit",
      organizerName: "Assemblée traditionnelle Ngondo",
      organizerEmail: "contact@exemple.cm",
      organizerWhatsapp: "690000000",
      externalUrl: "https://exemple.cm/ngondo",
      sourceUrl: "https://exemple.cm/agenda",
    });
  });

  test("titres de colonnes tolérants (accents, majuscules, ordre) ; lignes vides ignorées", () => {
    const rows = [
      ["LIEN DE L'ANNONCE", "Événement", "Date de début", "Téléphone", "Catégorie"],
      ["https://a.cm", "Concert A", "2026-12-24", "677 00 00 00", "Concert"],
      ["", "", "", "", ""],
    ];
    expect(rowsToCandidates(rows)).toEqual([
      { externalUrl: "https://a.cm", name: "Concert A", startDate: "2026-12-24", organizerWhatsapp: "677 00 00 00", category: "Concert" },
    ]);
  });

  test("sans colonnes Nom et Date : rien", () => {
    expect(rowsToCandidates([["Ville", "Prix"], ["Douala", "0"]])).toEqual([]);
  });
});
