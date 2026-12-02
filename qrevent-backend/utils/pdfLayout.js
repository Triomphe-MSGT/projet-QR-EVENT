const fs = require("fs");
const path = require("path");

/** Éléments graphiques communs à tous les rapports PDF de QR-Event. */
const BRAND = {
  dark: "#1e293b",
  muted: "#94a3b8",
  logoPath: path.join(__dirname, "../assets/logo.png"),
};

/** Bandeau d'en-tête (fond sombre, logo, nom de la plateforme). */
const drawBrandHeader = (doc) => {
  doc.rect(0, 0, doc.page.width, 80).fill(BRAND.dark);
  if (fs.existsSync(BRAND.logoPath)) {
    doc.image(BRAND.logoPath, 40, 15, { width: 50 });
  }
  doc
    .fillColor("#ffffff")
    .font("Helvetica-Bold")
    .fontSize(22)
    .text("QR-EVENT", 100, 25)
    .fontSize(10)
    .font("Helvetica")
    .text("PLATEFORME ÉVÉNEMENTIELLE PROFESSIONNELLE", 100, 50);
};

/**
 * Numérote toutes les pages (« Page x sur n »).
 * Le document doit être créé avec `bufferPages: true`.
 * La marge basse est neutralisée le temps d'écrire le pied de page :
 * sinon PDFKit considère le texte hors zone et ajoute une page blanche.
 */
const addPageFooters = (doc) => {
  const { start, count } = doc.bufferedPageRange();
  const generatedAt = new Date().toLocaleString("fr-FR");
  for (let i = start; i < start + count; i++) {
    doc.switchToPage(i);
    const bottomMargin = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc
      .fillColor(BRAND.muted)
      .fontSize(8)
      .text(`Page ${i + 1} sur ${count} - Généré le ${generatedAt}`, 0, doc.page.height - 32, {
        align: "center",
        width: doc.page.width,
        lineBreak: false,
      });
    doc.page.margins.bottom = bottomMargin;
  }
};

/** Nom de fichier sûr pour l'en-tête Content-Disposition. */
const toFileName = (prefix, label, extension) =>
  `${prefix}-${(label || "event").replace(/\s+/g, "_")}.${extension}`;

module.exports = { BRAND, drawBrandHeader, addPageFooters, toFileName };
