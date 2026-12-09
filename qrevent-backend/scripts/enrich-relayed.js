/**
 * Complète les événements relayés déjà publiés : image et description tirées de leur annonce.
 * Ne remplace ni une image existante ni une description saisie (seulement la description par défaut).
 *
 * Usage : node scripts/enrich-relayed.js [--dry-run]
 */
require("dotenv").config();
const mongoose = require("mongoose");
const config = require("../utils/config");
const Event = require("../models/event");
const { enrichFromAnnounce } = require("../services/announceImage");

const DEFAULT_DESCRIPTION = "Événement relayé par QR-Event. Informations et billets sur le site de l'organisateur.";
const dryRun = process.argv.includes("--dry-run");

(async () => {
  await mongoose.connect(config.MONGODB_URI);
  const events = await Event.find({
    relayed: true,
    visibility: { $ne: "private" },
    externalUrl: { $nin: [null, ""] },
    $or: [{ imageUrl: { $in: [null, ""] } }, { description: { $in: [null, "", DEFAULT_DESCRIPTION] } }],
  }).limit(500);
  console.log(`${events.length} événement(s) relayé(s) à compléter${dryRun ? " (simulation : rien ne sera modifié)" : ""}.`);
  let images = 0;
  let descriptions = 0;
  for (const event of events) {
    if (dryRun) {
      console.log(`- ${event.name} → ${event.externalUrl}`);
      continue;
    }
    const r = await enrichFromAnnounce(event, { replaceDescription: (d) => !d || d === DEFAULT_DESCRIPTION });
    if (r.image) images += 1;
    if (r.description) descriptions += 1;
    console.log(`- ${event.name} : ${r.image ? "image" : "pas d'image"}, ${r.description ? "description" : "pas de description"}`);
  }
  if (!dryRun) console.log(`\nTerminé : ${images} image(s), ${descriptions} description(s) ajoutée(s).`);
  await mongoose.disconnect();
})().catch((e) => {
  console.error("Erreur :", e.message);
  process.exit(1);
});
