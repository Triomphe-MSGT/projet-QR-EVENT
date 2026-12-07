/**
 * Régénère les QR codes des billets existants au format chiffré.
 *
 * Les jetons ne changent pas : seule l'image du QR est refaite (contenu chiffré,
 * sans donnée personnelle). Les participants voient le nouveau QR dans « Mes billets ».
 * Après exécution, définir QR_ALLOW_LEGACY=false pour refuser les anciens QR en clair.
 *
 * Usage : node scripts/migrate-qr-encryption.js [--dry-run]
 * Le script peut être relancé sans risque.
 */
require("dotenv").config();
const mongoose = require("mongoose");
const config = require("../utils/config");
const Inscription = require("../models/inscription");
const Invitation = require("../models/invitation");
const { buildTicketImage } = require("../services/qrCodeService");

const dryRun = process.argv.includes("--dry-run");

const migrateInscriptions = async () => {
  let count = 0;
  const cursor = Inscription.find({ qrCodeToken: { $exists: true, $ne: null } }).select("event qrCodeToken").cursor();
  for await (const inscription of cursor) {
    if (!inscription.event) continue;
    const qrCodeImage = await buildTicketImage(inscription.qrCodeToken, inscription.event);
    if (!dryRun) await Inscription.updateOne({ _id: inscription._id }, { $set: { qrCodeImage } });
    count += 1;
  }
  return count;
};

const migrateInvitations = async () => {
  let count = 0;
  const cursor = Invitation.find({ $or: [{ qrCodeToken: { $exists: true, $ne: null } }, { "companions.qrCodeToken": { $exists: true } }] }).cursor();
  for await (const invitation of cursor) {
    if (invitation.qrCodeToken) {
      invitation.qrCodeImage = await buildTicketImage(invitation.qrCodeToken, invitation.event);
      count += 1;
    }
    for (const companion of invitation.companions || []) {
      if (!companion.qrCodeToken) continue;
      companion.qrCodeImage = await buildTicketImage(companion.qrCodeToken, invitation.event);
      count += 1;
    }
    if (!dryRun) await invitation.save();
  }
  return count;
};

const run = async () => {
  try {
    await mongoose.connect(config.MONGODB_URI);
    const inscriptions = await migrateInscriptions();
    const guests = await migrateInvitations();
    console.log(`${dryRun ? "[essai] " : ""}Billets d'inscription : ${inscriptions}, billets d'invités : ${guests}.`);
  } catch (error) {
    console.error("Migration interrompue :", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

run();
