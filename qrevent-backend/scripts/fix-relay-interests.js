/**
 * Répare le compteur « personnes intéressées » des événements relayés.
 *  1. supprime les doublons (même événement, même clé) ;
 *  2. recrée l'index unique (il ne peut pas se créer tant que des doublons existent) ;
 *  3. recalcule chaque total : une personne = une clé principale. Les autres clés d'une même
 *     personne (alias) et les messages envoyés (mail:) ne comptent pas en plus.
 *
 * Usage : node scripts/fix-relay-interests.js [--dry-run]
 */
require("dotenv").config();
const mongoose = require("mongoose");
const config = require("../utils/config");
const Event = require("../models/event");
const RelayInterest = require("../models/relayInterest");

const dryRun = process.argv.includes("--dry-run");

(async () => {
  await mongoose.connect(config.MONGODB_URI);

  // 1. Doublons exacts
  const dups = await RelayInterest.aggregate([
    { $group: { _id: { event: "$event", key: "$key" }, ids: { $push: "$_id" }, n: { $sum: 1 } } },
    { $match: { n: { $gt: 1 } } },
  ]);
  const extra = dups.flatMap((d) => d.ids.slice(1));
  console.log(`Doublons à supprimer : ${extra.length}`);
  if (!dryRun && extra.length) await RelayInterest.deleteMany({ _id: { $in: extra } });

  // 2. Index unique
  if (!dryRun) {
    await RelayInterest.syncIndexes();
    console.log("Index unique (événement + clé) en place.");
  }

  // 3. Totaux : une personne = une clé principale (ni alias, ni message envoyé)
  const groups = await RelayInterest.aggregate([
    { $match: { key: { $not: /^mail:/ }, alias: { $ne: true } } },
    { $group: { _id: "$event", n: { $sum: 1 } } },
  ]);
  const byEvent = new Map(groups.map((g) => [String(g._id), g.n]));
  const events = await Event.find({ relayed: true }).select("name interest").lean();
  let changed = 0;
  for (const e of events) {
    const total = byEvent.get(String(e._id)) || 0;
    const before = e.interest?.total || 0;
    if (before === total) continue;
    changed += 1;
    console.log(`- ${e.name} : ${before} → ${total}`);
    if (!dryRun) await Event.updateOne({ _id: e._id }, { $set: { "interest.total": total, "interest.pending": Math.min(e.interest?.pending || 0, total) } });
  }
  console.log(`\n${changed} compteur(s) ${dryRun ? "à corriger (simulation : rien n'a été modifié)" : "corrigé(s)"}.`);
  await mongoose.disconnect();
})().catch((e) => {
  console.error("Erreur :", e.message);
  process.exit(1);
});
