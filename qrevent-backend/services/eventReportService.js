const PDFDocument = require("pdfkit");
const layout = require("../utils/pdfLayout");

const STATUS = {
  present: { label: "Présent", color: layout.BRAND.success },
  registered: { label: "Inscrit", color: layout.BRAND.muted },
};

// --- Données -------------------------------------------------------------------

/** « Dupont Jean Paul » → { nom: "Dupont", prenom: "Jean Paul" } */
const splitFullName = (fullName) => {
  const [nom, ...rest] = (fullName || "").split(" ");
  return { nom: nom || "N/A", prenom: rest.join(" ") || "N/A" };
};

const statusOf = (inscription) => (inscription.isValidated ? STATUS.present : STATUS.registered);

const computeAttendanceStats = (inscriptions) => {
  const totalRegistered = inscriptions.length;
  const totalValidated = inscriptions.filter((i) => i.isValidated).length;
  const participationRate = totalRegistered > 0 ? (totalValidated / totalRegistered) * 100 : 0;
  return { totalRegistered, totalValidated, participationRate };
};

/** Une ligne « à plat » par inscription, utilisée par le CSV et par le PDF. */
const toReportRow = (inscription) => {
  const p = inscription.participant || {};
  return {
    ...splitFullName(p.nom),
    email: p.email || "",
    sexe: p.sexe || "",
    profession: p.profession || "",
    phone: p.phone || "",
    status: statusOf(inscription),
    validatedAt: inscription.validatedAt ? new Date(inscription.validatedAt).toLocaleString() : "",
  };
};

// --- CSV -----------------------------------------------------------------------

const CSV_HEADER = ["Nom", "Prénom", "Email", "Sexe", "Profession", "Téléphone", "Statut", "Date Validation"];
const UTF8_BOM = "﻿";

const csvCell = (value) => `"${String(value).replace(/"/g, '""')}"`;

const buildCsvReport = (inscriptions) => {
  const lines = inscriptions.map(toReportRow).map((r) =>
    [r.nom, r.prenom, r.email, r.sexe, r.profession, r.phone, r.status.label, r.validatedAt].map(csvCell).join(",")
  );
  return UTF8_BOM + [CSV_HEADER.join(","), ...lines].join("\n");
};

// --- PDF -----------------------------------------------------------------------

const formatPrice = (price) => (price > 0 ? `${Number(price).toLocaleString("fr-FR")} FCFA` : "Gratuit");
const formatPlace = (event) =>
  event.format === "En ligne" ? "En ligne" : [event.city, event.neighborhood].filter(Boolean).join(", ") || "—";
const formatDate = (date) =>
  date ? new Date(date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "—";

const PARTICIPANT_COLUMNS = [
  { title: "Nom", width: 80, bold: true, value: (r) => r.nom },
  { title: "Prénom", width: 85, value: (r) => r.prenom },
  { title: "E-mail", width: 150, value: (r) => r.email },
  { title: "Téléphone", width: 85, value: (r) => r.phone },
  { title: "Profession", width: 85, value: (r) => r.profession },
  { title: "Statut", width: 55, bold: true, value: (r) => r.status.label, color: (r) => r.status.color },
];

/** Écrit le rapport PDF de l'événement dans le flux `output` (ex. la réponse HTTP). */
const writePdfReport = (output, event, inscriptions) => {
  const doc = layout.createDocument(PDFDocument, { title: `Rapport - ${event.name || "Événement"}` });
  doc.pipe(output);

  const stats = computeAttendanceStats(inscriptions);
  layout.drawBrandHeader(doc, { title: event.name || "Événement", subtitle: "Rapport de participation" });

  layout.drawKpis(doc, [
    { label: "Inscrits", value: stats.totalRegistered },
    { label: "Présents", value: stats.totalValidated },
    { label: "Taux de présence", value: `${stats.participationRate.toFixed(1)} %` },
    { label: "Prix du billet", value: formatPrice(event.price) },
  ]);

  layout.drawSectionTitle(doc, "Événement");
  layout.drawDetails(doc, [
    ["Date", formatDate(event.startDate)],
    ["Lieu", formatPlace(event)],
    ["Catégorie", event.category?.name || "—"],
    ["Format", event.format || "—"],
  ]);

  layout.drawSectionTitle(doc, "Participants");
  layout.drawTable(doc, PARTICIPANT_COLUMNS, inscriptions.map(toReportRow), { emptyText: "Aucun inscrit pour le moment." });

  layout.addPageFooters(doc);
  doc.end();
};

module.exports = { splitFullName, computeAttendanceStats, toReportRow, buildCsvReport, writePdfReport };
