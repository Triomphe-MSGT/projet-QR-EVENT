/**
 * Met en place les 10 catégories de base et y fusionne les anciennes catégories
 * (ex. « Conference » → « Conférences », « fete culturelle » → « Culture et traditions »).
 *
 * - Ancienne catégorie seule : elle est renommée (son identifiant ne change pas).
 * - Catégorie de base déjà présente : les événements de l'ancienne y sont déplacés,
 *   puis l'ancienne est supprimée.
 * Les catégories ajoutées par l'administrateur et sans équivalent ne sont pas touchées.
 *
 * Usage : node scripts/seed-base-categories.js [--dry-run]   (peut être relancé sans risque)
 */
require("dotenv").config();
const mongoose = require("mongoose");
const config = require("../utils/config");
const Category = require("../models/category");
const Event = require("../models/event");
const User = require("../models/user");
const { BASE_CATEGORIES, normalizeName, ensureBaseCategories } = require("../utils/baseCategories");

const dryRun = process.argv.includes("--dry-run");
const log = (msg) => console.log(`${dryRun ? "[essai] " : ""}${msg}`);

const mergeInto = async (source, target) => {
  log(`« ${source.name} » fusionnée dans « ${target.name} »`);
  if (dryRun) return;
  await Event.updateMany({ category: source._id }, { $set: { category: target._id } });
  await Category.updateOne({ _id: target._id }, { $addToSet: { events: { $each: source.events || [] } } });
  await User.updateMany({ "preferences.categories": source._id }, { $addToSet: { "preferences.categories": target._id } });
  await User.updateMany({}, { $pull: { "preferences.categories": source._id } });
  await Category.deleteOne({ _id: source._id });
};

const run = async () => {
  try {
    await mongoose.connect(config.MONGODB_URI);
    for (const base of BASE_CATEGORIES) {
      const all = await Category.find().lean();
      const target = all.find((c) => normalizeName(c.name) === normalizeName(base.name));
      const legacyKeys = new Set(base.legacy.map(normalizeName));
      const sources = all.filter((c) => c !== target && legacyKeys.has(normalizeName(c.name)));

      if (!target && sources.length) {
        const [keep, ...others] = sources;
        log(`« ${keep.name} » renommée en « ${base.name} »`);
        if (!dryRun) await Category.updateOne({ _id: keep._id }, { $set: { name: base.name, icon: base.icon, description: base.description } });
        for (const other of others) await mergeInto(other, { ...keep, name: base.name });
      } else if (target) {
        if (!dryRun) await Category.updateOne({ _id: target._id }, { $set: { icon: target.icon || base.icon, description: target.description || base.description } });
        for (const source of sources) await mergeInto(source, target);
      }
    }
    const created = dryRun ? 0 : await ensureBaseCategories(Category);
    log(`Catégories de base créées : ${created}.`);
  } catch (error) {
    console.error("Erreur :", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

run();
