/**
 * Inventaire après la perte des collections users / events / categories / inscriptions.
 * LECTURE SEULE : ne modifie rien. Écrit un rapport JSON (scripts/inventaire-<date>.json).
 *
 * Usage : node scripts/inventaire-apres-perte.js
 *
 * Il rassemble, depuis les collections restées intactes (paiements, notifications,
 * invitations, historique, relais), tout ce qui permet de retrouver :
 *  - les utilisateurs (identifiant d'origine, nom, e-mail, téléphone connus) ;
 *  - les événements (identifiant d'origine, nom, organisateur, dates connues).
 */
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const config = require("../utils/config");

const TEST_EMAIL = /@(example\.com|test\.com|test\.cm)$/i;

const add = (map, id, info) => {
  if (!id) return;
  const key = String(id);
  const cur = map.get(key) || { id: key, sources: [] };
  for (const [k, v] of Object.entries(info)) {
    if (k === "source") { if (!cur.sources.includes(v)) cur.sources.push(v); continue; }
    if (v && !cur[k]) cur[k] = v;
  }
  map.set(key, cur);
};

const run = async () => {
  await mongoose.connect(config.MONGODB_URI);
  const db = mongoose.connection.db;
  const names = (await db.listCollections().toArray()).map((c) => c.name).sort();

  console.log("\n== Collections ==");
  const counts = {};
  for (const n of names) counts[n] = await db.collection(n).countDocuments();
  console.table(counts);

  const col = (n) => (names.includes(n) ? db.collection(n) : null);
  const users = new Map();
  const events = new Map();

  // Paiements : acheteur + événement + coordonnées saisies
  for (const p of (await col("payments")?.find({}).toArray()) || []) {
    const d = p.participationData || {};
    add(users, p.user, { nom: d.fullName || d.nom, email: d.email, phone: d.phone, source: "paiement" });
    add(events, p.event, { price: p.amount, source: "paiement" });
  }
  // Invitations : invités (souvent sans compte) + événement
  for (const i of (await col("invitations")?.find({}).toArray()) || []) {
    add(events, i.event, { source: "invitation" });
  }
  // Historique : résumé des événements terminés + organisateur
  for (const a of (await col("eventarchives")?.find({}).toArray()) || []) {
    add(events, a.eventId || a.event || a._id, { name: a.name, startDate: a.startDate, city: a.city, organizer: a.organizer && String(a.organizer), source: "historique" });
    add(users, a.organizer, { role: "Organisateur", source: "historique" });
  }
  // Notifications : destinataires + événements cités
  for (const n of (await col("notifications")?.find({}).toArray()) || []) {
    add(users, n.user, { source: "notification" });
    if (n.event) add(events, n.event, { source: "notification" });
  }

  // Ce qui reste dans users / events (dont les restes des tests)
  const leftUsers = (await col("users")?.find({}, { projection: { nom: 1, email: 1, role: 1 } }).toArray()) || [];
  const leftEvents = (await col("events")?.find({}, { projection: { name: 1, organizer: 1 } }).toArray()) || [];
  const testUsers = leftUsers.filter((u) => TEST_EMAIL.test(u.email || ""));

  console.log("\n== Restes dans la base ==");
  console.log(`Utilisateurs : ${leftUsers.length} (dont ${testUsers.length} créés par les tests)`);
  leftUsers.forEach((u) => console.log(`  - ${u.nom} <${u.email}> ${u.role}${TEST_EMAIL.test(u.email || "") ? "  [TEST]" : ""}`));
  console.log(`Événements : ${leftEvents.length}`);
  leftEvents.forEach((e) => console.log(`  - ${e.name}`));

  const usersList = [...users.values()];
  const eventsList = [...events.values()];
  console.log("\n== Retrouvables depuis les autres collections ==");
  console.log(`Utilisateurs : ${usersList.length} (dont ${usersList.filter((u) => u.email).length} avec e-mail)`);
  console.log(`Événements  : ${eventsList.length} (dont ${eventsList.filter((e) => e.name).length} avec nom)`);

  const file = path.join(__dirname, `inventaire-${new Date().toISOString().slice(0, 10)}.json`);
  fs.writeFileSync(file, JSON.stringify({ counts, leftUsers, leftEvents, users: usersList, events: eventsList }, null, 2));
  console.log(`\nRapport complet : ${file}`);
  console.log("Il contient des données personnelles : ne le publiez pas, ne le commitez pas.");
};

run()
  .catch((e) => { console.error("Erreur :", e.message); process.exitCode = 1; })
  .finally(() => mongoose.connection.close());
