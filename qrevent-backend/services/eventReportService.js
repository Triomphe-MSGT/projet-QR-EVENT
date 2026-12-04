const PDFDocument = require("pdfkit");
const { BRAND, drawBrandHeader, addPageFooters } = require("../utils/pdfLayout");

const FONT_BOLD = "Helvetica-Bold";
const FONT_REGULAR = "Helvetica";
const ACCENT = "#3b82f6";
const BODY_TEXT = "#475569";
const RULE = "#cbd5e1";
const PAGE_BOTTOM_LIMIT = 750;

const STATUS = {
  present: { label: "Présent", color: "#10b981" },
  registered: { label: "Inscrit", color: "#64748b" },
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

const TABLE_COLUMNS = [
  { key: "nom", title: "NOM", x: 40, width: 75 },
  { key: "prenom", title: "PRÉNOM", x: 120, width: 85 },
  { key: "email", title: "EMAIL", x: 210, width: 145 },
  { key: "phone", title: "TÉLÉPHONE", x: 360, width: 85 },
  { key: "profession", title: "PROFESSION", x: 450, width: 75 },
];
const STATUS_COLUMN = { x: 525, width: 45 };
const NO_WRAP = { lineBreak: false };

const formatPrice = (price) => (price > 0 ? `${price} FCFA` : "Gratuit");
const formatPlace = (event) =>
  event.format === "En ligne" ? "En ligne" : `${event.city || "N/A"}${event.neighborhood ? ", " + event.neighborhood : ""}`;

const drawSectionTitle = (doc, title, x, y) => {
  doc.font(FONT_BOLD).fontSize(14).fillColor(BRAND.dark).text(title, x, y);
  doc.rect(x, doc.y + 2, 240, 1).fill(RULE);
  doc.moveDown(0.8);
  doc.font(FONT_REGULAR).fontSize(10).fillColor(BODY_TEXT);
};

const drawSummary = (doc, event, stats) => {
  doc.font(FONT_BOLD).fontSize(20).fillColor(BRAND.dark).text("Rapport d'Événement", 40, 120, { align: "center" });
  doc.fontSize(16).fillColor(ACCENT).text(event.name || "N/A", { align: "center" });
  doc.moveDown(1.5);

  const top = doc.y;
  drawSectionTitle(doc, "Détails de l'Événement", 40, top);
  const startDate = event.startDate ? new Date(event.startDate).toLocaleDateString("fr-FR") : "N/A";
  doc.text(`Date: ${startDate}`);
  doc.text(`Lieu: ${formatPlace(event)}`);
  doc.text(`Catégorie: ${event.category?.name || "N/A"}`);
  doc.text(`Prix: ${formatPrice(event.price)}`);

  drawSectionTitle(doc, "Statistiques", 320, top);
  doc.text(`Total Inscrits: ${stats.totalRegistered}`, 320);
  doc.text(`Total Présents: ${stats.totalValidated}`, 320);
  doc.text(`Taux de Participation: ${stats.participationRate.toFixed(1)}%`, 320);
  doc.moveDown(4);
};

/** En-tête du tableau : écrit une seule fois, réutilisé à chaque nouvelle page. */
const drawTableHeader = (doc, y) => {
  doc.font(FONT_BOLD).fontSize(9).fillColor(BRAND.dark);
  TABLE_COLUMNS.forEach((col) => doc.text(col.title, col.x, y, NO_WRAP));
  doc.text("STATUT", STATUS_COLUMN.x, y, NO_WRAP);
  doc.strokeColor(RULE).lineWidth(1).moveTo(40, y + 15).lineTo(560, y + 15).stroke();
  doc.font(FONT_REGULAR).fontSize(8);
  doc.y = y + 25;
};

const drawTableRow = (doc, row, index) => {
  const y = doc.y;
  if (index % 2 === 0) doc.rect(35, y - 5, 530, 18).fill("#f8fafc");
  doc.fillColor(BRAND.dark);
  TABLE_COLUMNS.forEach((col) =>
    doc.text(row[col.key] || "N/A", col.x, y, { ...NO_WRAP, width: col.width, ellipsis: true })
  );
  doc.fillColor(row.status.color).font(FONT_BOLD).text(row.status.label.toUpperCase(), STATUS_COLUMN.x, y, NO_WRAP);
  doc.fillColor(BRAND.dark).font(FONT_REGULAR);
  doc.y = y + 18;
};

const drawParticipantsTable = (doc, rows) => {
  doc.font(FONT_BOLD).fontSize(14).fillColor(BRAND.dark).text("Liste des Participants", 40);
  doc.moveDown(0.8);
  drawTableHeader(doc, doc.y);
  rows.forEach((row, index) => {
    if (doc.y > PAGE_BOTTOM_LIMIT) {
      doc.addPage();
      drawTableHeader(doc, 40);
    }
    drawTableRow(doc, row, index);
  });
};

/** Écrit le rapport PDF de l'événement dans le flux `output` (ex. la réponse HTTP). */
const writePdfReport = (output, event, inscriptions) => {
  const doc = new PDFDocument({ margin: 40, layout: "portrait", size: "A4", bufferPages: true });
  doc.pipe(output);
  drawBrandHeader(doc);
  drawSummary(doc, event, computeAttendanceStats(inscriptions));
  drawParticipantsTable(doc, inscriptions.map(toReportRow));
  addPageFooters(doc);
  doc.end();
};

module.exports = { splitFullName, computeAttendanceStats, toReportRow, buildCsvReport, writePdfReport };
