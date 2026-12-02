/**
 * Tests unitaires des modules extraits lors du refactoring.
 */
const { splitFullName, computeAttendanceStats, buildCsvReport, toReportRow } = require("../../services/eventReportService");
const { buildRegistrationEmail, escapeHtml } = require("../../templates/registrationEmail");
const { toFileName } = require("../../utils/pdfLayout");
const { HttpError, badRequest, forbidden, conflict } = require("../../utils/httpError");
const { errorHandler } = require("../../utils/middleware");

describe("eventReportService", () => {
  test("splitFullName sépare le premier mot (nom) du reste (prénoms)", () => {
    expect(splitFullName("Dupont Jean Paul")).toEqual({ nom: "Dupont", prenom: "Jean Paul" });
    expect(splitFullName("Awa")).toEqual({ nom: "Awa", prenom: "N/A" });
    expect(splitFullName(undefined)).toEqual({ nom: "N/A", prenom: "N/A" });
  });

  test("computeAttendanceStats calcule le taux de participation", () => {
    expect(computeAttendanceStats([{ isValidated: true }, { isValidated: false }, { isValidated: true }, {}]))
      .toEqual({ totalRegistered: 4, totalValidated: 2, participationRate: 50 });
    expect(computeAttendanceStats([]).participationRate).toBe(0);
  });

  test("toReportRow tolère une inscription sans participant", () => {
    const row = toReportRow({ isValidated: false });
    expect(row).toMatchObject({ nom: "N/A", prenom: "N/A", email: "", status: { label: "Inscrit" } });
  });

  test("buildCsvReport échappe les guillemets (CSV valide)", () => {
    const csv = buildCsvReport([{ participant: { nom: 'Ngo "Mama" Rose', email: "r@test.cm" }, isValidated: true }]);
    const [, line] = csv.replace(/^﻿/, "").split("\n");
    expect(line.startsWith('"Ngo","""Mama"" Rose","r@test.cm"')).toBe(true);
    expect(line).toContain('"Présent"');
  });
});

describe("registrationEmail", () => {
  const event = { name: "Salon <Tech>", city: "Yaoundé", startDate: new Date("2030-03-01") };

  test("escapeHtml neutralise les balises", () => {
    expect(escapeHtml('<img src=x onerror="alert(1)">')).toBe("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(escapeHtml(null)).toBe("");
  });

  test("les données utilisateur sont échappées dans le HTML (pas d'injection)", () => {
    const { html } = buildRegistrationEmail({ participantName: "<script>x</script>", event, hasQrCode: false });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("Salon &lt;Tech&gt;");
  });

  test("mention du QR Code uniquement si un billet a été généré", () => {
    const withQr = buildRegistrationEmail({ participantName: "Awa", event, hasQrCode: true });
    const withoutQr = buildRegistrationEmail({ participantName: "Awa", event, hasQrCode: false });
    expect(withQr.subject).toBe("Confirmation: Salon <Tech>");
    expect(withQr.text).toContain("QR Code d'accès");
    expect(withoutQr.text).not.toContain("QR Code");
    expect(withoutQr.html).not.toContain("présenter à l'entrée");
  });
});

describe("pdfLayout.toFileName", () => {
  test("remplace les espaces et gère l'absence de nom", () => {
    expect(toFileName("rapport", "Festival  Ngondo 2030", "pdf")).toBe("rapport-Festival_Ngondo_2030.pdf");
    expect(toFileName("rapport", undefined, "csv")).toBe("rapport-event.csv");
  });
});

describe("HttpError + errorHandler", () => {
  const mockRes = () => {
    const res = {};
    res.status = jest.fn(() => res);
    res.json = jest.fn(() => res);
    return res;
  };

  test("les fabriques produisent le bon statut", () => {
    expect(badRequest("x")).toBeInstanceOf(HttpError);
    expect(badRequest("x").status).toBe(400);
    expect(forbidden().message).toBe("Action non autorisée.");
    expect(conflict("dup").status).toBe(409);
  });

  test("errorHandler traduit une HttpError en réponse JSON", () => {
    const res = mockRes();
    errorHandler(forbidden("Non"), {}, res, jest.fn());
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: "Non" });
  });

  test("errorHandler renvoie 500 pour une erreur inattendue", () => {
    const res = mockRes();
    errorHandler(new Error("boom"), {}, res, jest.fn());
    expect(res.status).toHaveBeenCalledWith(500);
  });
});
