/**
 * Mise en page commune des PDF de QR-Event (rapports d'événement et d'administration).
 *
 * Charte : page blanche, fin bandeau au dégradé QR-Event, logo Q, titres sombres,
 * chiffres clés en cartes, tableaux à lignes alternées. Polices standard du PDF
 * (Helvetica) : rien à embarquer, fichiers légers, impression correcte en noir et blanc.
 */
const fs = require("fs");
const path = require("path");

const BRAND = {
  orange: "#FF8A1F",
  coral: "#FF4D3D",
  berry: "#E6246E",
  ink: "#0B0F1A",
  text: "#3A4052",
  muted: "#646B7D",
  line: "#E6E7EC",
  zebra: "#F6F5F8",
  success: "#15803D",
  logoPath: path.join(__dirname, "../assets/logo-mark.png"),
};

const FONT = { regular: "Helvetica", bold: "Helvetica-Bold" };
const MARGIN = 40;
const BAND_HEIGHT = 6;
const FOOTER_SPACE = 20;

const contentWidth = (doc) => doc.page.width - MARGIN * 2;
const bottomLimit = (doc) => doc.page.height - doc.page.margins.bottom - FOOTER_SPACE;

/** Fin bandeau dégradé (orange → corail → framboise) en haut de chaque page. */
const drawBand = (doc) => {
  const gradient = doc.linearGradient(0, 0, doc.page.width, 0);
  gradient.stop(0, BRAND.orange).stop(0.55, BRAND.coral).stop(1, BRAND.berry);
  doc.save().rect(0, 0, doc.page.width, BAND_HEIGHT).fill(gradient).restore();
};

/** Nouvelle page à la charte (bandeau), le curseur en haut de la zone de contenu. */
const newPage = (doc) => {
  doc.addPage();
  drawBand(doc);
  doc.y = MARGIN;
};

/** Ajoute une page si moins de `needed` points restent avant le bas de page. */
const ensureSpace = (doc, needed) => {
  if (doc.y + needed > bottomLimit(doc)) newPage(doc);
};

/**
 * En-tête de la première page : logo, « QR-Event », date, titre du document et sous-titre.
 * Laisse doc.y sous l'en-tête.
 */
const drawBrandHeader = (doc, { title, subtitle } = {}) => {
  drawBand(doc);
  const top = 30;
  if (fs.existsSync(BRAND.logoPath)) doc.image(BRAND.logoPath, MARGIN, top, { width: 28 });
  doc.font(FONT.bold).fontSize(14).fillColor(BRAND.ink).text("QR-Event", MARGIN + 36, top + 7, { lineBreak: false });
  const today = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  doc.font(FONT.regular).fontSize(9).fillColor(BRAND.muted).text(today, MARGIN, top + 9, { width: contentWidth(doc), align: "right" });

  let y = top + 52;
  if (title) {
    doc.font(FONT.bold).fontSize(22).fillColor(BRAND.ink).text(title, MARGIN, y, { width: contentWidth(doc) });
    y = doc.y + 2;
  }
  if (subtitle) {
    doc.font(FONT.regular).fontSize(11).fillColor(BRAND.muted).text(subtitle, MARGIN, y, { width: contentWidth(doc) });
    y = doc.y;
  }
  doc.y = y + 18;
};

/** Titre de section, précédé d'un petit trait corail. */
const drawSectionTitle = (doc, title) => {
  ensureSpace(doc, 70);
  const y = doc.y;
  doc.save().roundedRect(MARGIN, y + 2, 3, 13, 1.5).fill(BRAND.coral).restore();
  doc.font(FONT.bold).fontSize(13).fillColor(BRAND.ink).text(title, MARGIN + 10, y, { width: contentWidth(doc) - 10 });
  doc.y += 8;
};

/** Cartes « chiffre clé » : [{ label, value }], jusqu'à 4 par ligne. */
const drawKpis = (doc, items) => {
  const gap = 10;
  const perRow = Math.min(4, items.length);
  const width = (contentWidth(doc) - gap * (perRow - 1)) / perRow;
  const height = 54;
  const textOpts = (w) => ({ width: w, lineBreak: false, ellipsis: true });
  for (let i = 0; i < items.length; i += perRow) {
    ensureSpace(doc, height + gap);
    const y = doc.y;
    items.slice(i, i + perRow).forEach((item, j) => {
      const x = MARGIN + j * (width + gap);
      doc.save().roundedRect(x, y, width, height, 8).fill(BRAND.zebra).restore();
      doc.font(FONT.regular).fontSize(8.5).fillColor(BRAND.muted).text(item.label, x + 12, y + 10, textOpts(width - 24));
      doc.font(FONT.bold).fontSize(17).fillColor(BRAND.ink).text(String(item.value), x + 12, y + 25, textOpts(width - 24));
    });
    doc.y = y + height + gap;
  }
  doc.y += 8;
};

/** Paires [libellé, valeur] sur deux colonnes. */
const drawDetails = (doc, pairs) => {
  const colWidth = contentWidth(doc) / 2;
  for (let i = 0; i < pairs.length; i += 2) {
    ensureSpace(doc, 32);
    const y = doc.y;
    pairs.slice(i, i + 2).forEach(([label, value], j) => {
      const x = MARGIN + j * colWidth;
      doc.font(FONT.regular).fontSize(8.5).fillColor(BRAND.muted).text(label, x, y, { width: colWidth - 12, lineBreak: false });
      doc.font(FONT.bold).fontSize(10.5).fillColor(BRAND.ink).text(String(value ?? "—"), x, y + 11, { width: colWidth - 12, lineBreak: false, ellipsis: true });
    });
    doc.y = y + 32;
  }
  doc.y += 6;
};

/**
 * Tableau générique, en-tête répété à chaque page.
 * @param {Array<{ title: string, width: number, align?: string, bold?: boolean,
 *                 value: (row: object) => unknown, color?: (row: object) => string }>} columns
 *        `width` est relatif : les colonnes sont mises à l'échelle de la page.
 */
const drawTable = (doc, columns, rows, { emptyText = "Aucune donnée." } = {}) => {
  const total = columns.reduce((sum, c) => sum + c.width, 0);
  const scale = contentWidth(doc) / total;
  let x = MARGIN;
  const cols = columns.map((c) => {
    const col = { ...c, x, w: c.width * scale };
    x += col.w;
    return col;
  });
  const rowHeight = 20;
  const pad = 6;
  const cell = (c, text, y) =>
    doc.text(text, c.x + pad, y + 6, { width: c.w - pad * 2, align: c.align || "left", lineBreak: false, ellipsis: true });

  const drawHeader = () => {
    const y = doc.y;
    doc.font(FONT.bold).fontSize(8.5).fillColor(BRAND.muted);
    cols.forEach((c) => cell(c, c.title, y));
    doc.save().moveTo(MARGIN, y + rowHeight).lineTo(MARGIN + contentWidth(doc), y + rowHeight).lineWidth(0.8).strokeColor(BRAND.line).stroke().restore();
    doc.y = y + rowHeight + 2;
  };

  ensureSpace(doc, rowHeight * 3);
  drawHeader();
  if (!rows.length) {
    doc.font(FONT.regular).fontSize(9.5).fillColor(BRAND.muted).text(emptyText, MARGIN + pad, doc.y + 6);
    doc.y += 10;
    return;
  }

  rows.forEach((row, index) => {
    if (doc.y + rowHeight > bottomLimit(doc)) {
      newPage(doc);
      drawHeader();
    }
    const y = doc.y;
    if (index % 2 === 1) doc.save().rect(MARGIN, y, contentWidth(doc), rowHeight).fill(BRAND.zebra).restore();
    cols.forEach((c) => {
      const value = c.value(row);
      doc.font(c.bold ? FONT.bold : FONT.regular).fontSize(8.5).fillColor(c.color ? c.color(row) : BRAND.text);
      cell(c, value === undefined || value === null || value === "" ? "—" : String(value), y);
    });
    doc.y = y + rowHeight;
  });
  doc.y += 12;
};

/**
 * Pied de page : « QR-Event » à gauche, « Page x sur n » à droite.
 * Le document doit être créé avec `bufferPages: true`. La marge basse est neutralisée
 * le temps d'écrire, sinon PDFKit ajoute une page blanche.
 */
const addPageFooters = (doc) => {
  const { start, count } = doc.bufferedPageRange();
  for (let i = start; i < start + count; i += 1) {
    doc.switchToPage(i);
    const bottomMargin = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const y = doc.page.height - 28;
    doc.save().moveTo(MARGIN, y - 8).lineTo(doc.page.width - MARGIN, y - 8).lineWidth(0.6).strokeColor(BRAND.line).stroke().restore();
    doc.font(FONT.regular).fontSize(8).fillColor(BRAND.muted);
    doc.text("QR-Event", MARGIN, y, { lineBreak: false });
    doc.text(`Page ${i - start + 1} sur ${count}`, MARGIN, y, { width: contentWidth(doc), align: "right", lineBreak: false });
    doc.page.margins.bottom = bottomMargin;
  }
};

/** Nouveau document A4 à la charte (pages bufferisées pour la numérotation). */
const createDocument = (PDFDocument, { layout = "portrait", title } = {}) =>
  new PDFDocument({ size: "A4", layout, margin: MARGIN, bufferPages: true, info: { Title: title || "QR-Event", Author: "QR-Event" } });

/** Nom de fichier sûr (sans accents ni caractères spéciaux) pour Content-Disposition. */
const toFileName = (prefix, label, extension) => {
  const safe = String(label || "event")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9-]+/g, "_")
    .slice(0, 60);
  return `${prefix}-${safe}.${extension}`;
};

module.exports = {
  BRAND,
  FONT,
  createDocument,
  drawBrandHeader,
  drawSectionTitle,
  drawKpis,
  drawDetails,
  drawTable,
  ensureSpace,
  addPageFooters,
  toFileName,
};
