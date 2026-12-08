const Event = require("../models/event");
const Inscription = require("../models/inscription");
const User = require("../models/user");
const { Parser } = require("json2csv");
const PDFDocument = require("pdfkit");
const layout = require("../utils/pdfLayout");

const USER_COLUMNS = [
  { title: "Nom", width: 85, bold: true, value: (u) => u.nom },
  { title: "Prénom", width: 95, value: (u) => u.prenom },
  { title: "E-mail", width: 170, value: (u) => u.email },
  { title: "Rôle", width: 80, value: (u) => u.role },
  { title: "Téléphone", width: 90, value: (u) => u.phone },
  { title: "Profession", width: 110, value: (u) => u.profession },
  { title: "Organisés", width: 60, align: "right", value: (u) => u.organizedCount },
  { title: "Participations", width: 75, align: "right", value: (u) => u.participatedCount },
];

/** Rapport global administrateur (A4 paysage) : chiffres clés puis liste des utilisateurs. */
const writeAdminPdfReport = (res, stats, users) => {
  const doc = layout.createDocument(PDFDocument, { layout: "landscape", title: "Rapport administrateur" });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="rapport_admin_${new Date().toISOString().split("T")[0]}.pdf"`);
  doc.pipe(res);

  layout.drawBrandHeader(doc, { title: "Rapport administrateur", subtitle: "Vue d'ensemble de la plateforme" });

  layout.drawSectionTitle(doc, "Utilisateurs");
  layout.drawKpis(doc, [
    { label: "Utilisateurs", value: stats.totalUsers },
    { label: "Participants", value: stats.participantCount },
    { label: "Organisateurs", value: stats.organizerCount },
    { label: "Administrateurs", value: stats.adminCount },
  ]);

  layout.drawSectionTitle(doc, "Événements et inscriptions");
  layout.drawKpis(doc, [
    { label: "Événements", value: stats.totalEvents },
    { label: "Inscriptions", value: stats.totalRegistrations },
    { label: "Billets validés", value: stats.qrValidated },
    { label: "Inscriptions par événement", value: stats.avgPerEvent },
  ]);

  layout.drawSectionTitle(doc, "Liste des utilisateurs");
  layout.drawTable(doc, USER_COLUMNS, users, { emptyText: "Aucun utilisateur." });

  layout.addPageFooters(doc);
  doc.end();
};

const getOrganizerStats = async (req, res, next) => {
  try {
    const organizerId = req.user.id;

    const organizerEvents = await Event.find({ organizer: organizerId }).select("_id");
    const eventIds = organizerEvents.map((e) => e._id);

    const totalEvents = eventIds.length;

    const totalRegistrations = await Inscription.countDocuments({
      event: { $in: eventIds },
    });

    const qrValidated = await Inscription.countDocuments({
      event: { $in: eventIds },
      isValidated: true,
    });

    res.json({
      totalEvents,
      totalRegistrations,
      qrValidated,
    });
  } catch (error) {
    console.error("❌ Error fetching organizer stats:", error);
    next(error);
  }
};

const getAdminStats = async (req, res, next) => {
  try {
    const totalUsers = await User.countDocuments();
    const participantCount = await User.countDocuments({ role: "Participant" });
    const organizerCount = await User.countDocuments({ role: "Organisateur" });
    const adminCount = await User.countDocuments({ role: "Administrateur" });

    const totalEvents = await Event.countDocuments();
    const totalRegistrations = await Inscription.countDocuments();
    const qrValidated = await Inscription.countDocuments({ isValidated: true });

    const avgPerEvent = totalEvents > 0 ? (totalRegistrations / totalEvents) : 0;

    res.json({
      totalUsers,
      participantCount,
      organizerCount,
      adminCount,
      totalEvents,
      totalRegistrations,
      qrValidated,
      avgPerEvent,
    });
  } catch (error) {
    console.error("❌ Erreur stats admin:", error);
    next(error);
  }
};

const generateAdminReport = async (req, res, next) => {
  try {
    // --- Vérification du rôle ---
    if (req.user.role !== "Administrateur") {
      return res.status(403).json({ error: "Accès refusé" });
    }

    const format = req.query.format || "csv"; // Par défaut CSV pour rétrocompatibilité

    // --- 1. Données statistiques ---
    const totalUsers = await User.countDocuments();
    const participantCount = await User.countDocuments({ role: "Participant" });
    const organizerCount = await User.countDocuments({ role: "Organisateur" });
    const adminCount = await User.countDocuments({ role: "Administrateur" });
    const totalEvents = await Event.countDocuments();
    const totalRegistrations = await Inscription.countDocuments();
    const qrValidated = await Inscription.countDocuments({ isValidated: true });

    const avgPerEvent =
      totalEvents > 0 ? (totalRegistrations / totalEvents) : 0;

    // --- 2. Utilisateurs avec statistiques ---
    const usersRaw = await User.find({})
      .select("nom email role sexe profession phone participatedEvents")
      .lean();

    const allUsers = await Promise.all(
      usersRaw.map(async (u) => {
        const organizedCount = await Event.countDocuments({ organizer: u._id });
        const names = (u.nom || "").split(" ");
        const nom = names[0] || "N/A";
        const prenom = names.slice(1).join(" ") || "N/A";
        
        return {
          ...u,
          nom,
          prenom,
          organizedCount,
          participatedCount: u.participatedEvents?.length || 0,
        };
      })
    );

    // --- GÉNÉRATION PDF ---
    if (format === "pdf") {
      writeAdminPdfReport(res, {
        totalUsers, participantCount, organizerCount, adminCount,
        totalEvents, totalRegistrations, qrValidated, avgPerEvent,
      }, allUsers);
      return;
    }

    // --- GÉNÉRATION CSV ---
    const statsData = [
      { Statistique: "Total Utilisateurs", Valeur: totalUsers },
      { Statistique: "Participants", Valeur: participantCount },
      { Statistique: "Organisateurs", Valeur: organizerCount },
      { Statistique: "Administrateurs", Valeur: adminCount },
      { Statistique: "Total Événements", Valeur: totalEvents },
      { Statistique: "Total Inscriptions", Valeur: totalRegistrations },
      { Statistique: "Tickets Validés", Valeur: qrValidated },
      { Statistique: "Moyenne inscriptions / événement", Valeur: avgPerEvent },
    ];

    const statsParser = new Parser({ fields: ["Statistique", "Valeur"], delimiter: ";" });
    const statsCsv = statsParser.parse(statsData);

    const userFields = [
      { label: "Nom", value: "nom" },
      { label: "Prénom", value: "prenom" },
      { label: "Email", value: "email" },
      { label: "Rôle", value: "role" },
      { label: "Sexe", value: "sexe" },
      { label: "Téléphone", value: "phone" },
      { label: "Profession", value: "profession" },
      { label: "Événements Organisés", value: "organizedCount" },
      { label: "Événements Participés", value: "participatedCount" },
    ];

    const userParser = new Parser({ fields: userFields, delimiter: ";" });
    const usersCsv = userParser.parse(allUsers);

    const combinedCsv =
      `RAPPORT GLOBAL QR-EVENT\n` +
      `Généré le: ${new Date().toLocaleString("fr-FR")}\n\n` +
      `STATISTIQUES GÉNÉRALES\n` +
      `${statsCsv}\n\n` +
      `LISTE DES UTILISATEURS\n` +
      `${usersCsv}\n`;

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="rapport_admin_${new Date().toISOString().split("T")[0]}.csv"`
    );

    // Ajouter le BOM UTF-8 pour Excel
    res.status(200).send("\uFEFF" + combinedCsv);
  } catch (error) {
    console.error("❌ Erreur génération rapport admin:", error);
    next(error);
  }
};

module.exports = {
  getOrganizerStats,
  getAdminStats,
  generateAdminReport,
};
