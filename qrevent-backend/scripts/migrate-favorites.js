/**
 * Avant cette version, le bouton « J'aime » servait aussi de favori.
 * Ce script recopie, une fois, les anciens « J'aime » dans les favoris (savedBy),
 * pour que chacun retrouve ses favoris. Les « J'aime » restent comptés.
 *
 * Usage : node scripts/migrate-favorites.js   (sans effet sur un événement qui a déjà des favoris)
 */
require("dotenv").config();
const mongoose = require("mongoose");
const config = require("../utils/config");
const Event = require("../models/event");

const run = async () => {
  try {
    await mongoose.connect(config.MONGODB_URI);
    const result = await Event.updateMany(
      { "likes.0": { $exists: true }, $or: [{ savedBy: { $exists: false } }, { savedBy: { $size: 0 } }] },
      [{ $set: { savedBy: "$likes" } }]
    );
    console.log(`Événements mis à jour : ${result.modifiedCount}.`);
  } catch (error) {
    console.error("Erreur :", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

run();
