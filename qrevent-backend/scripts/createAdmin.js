/**
 * Crée ou promeut un compte administrateur.
 *
 * Usage : ADMIN_EMAIL=... ADMIN_PASSWORD=... ADMIN_NAME=... node scripts/createAdmin.js
 * Aucun identifiant n'est écrit dans le code : ils viennent de l'environnement.
 */
require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const User = require("../models/user");
const config = require("../utils/config");
const { isValidPassword, PASSWORD_POLICY_MESSAGE } = require("../utils/password");

const BCRYPT_ROUNDS = 12;

const createAdmin = async () => {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  const nom = (process.env.ADMIN_NAME || "Administrateur").trim();

  if (!email || !password) {
    console.error("ADMIN_EMAIL et ADMIN_PASSWORD sont requis (variables d'environnement).");
    process.exitCode = 1;
    return;
  }
  if (!isValidPassword(password)) {
    console.error(PASSWORD_POLICY_MESSAGE);
    process.exitCode = 1;
    return;
  }

  try {
    await mongoose.connect(config.MONGODB_URI);
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const existing = await User.findOne({ email }).collation({ locale: "en", strength: 2 });

    if (existing) {
      Object.assign(existing, { passwordHash, role: "Administrateur", nom, emailVerified: true });
      await existing.save();
      console.log("Compte existant promu administrateur.");
    } else {
      await new User({ nom, email, passwordHash, role: "Administrateur", emailVerified: true }).save();
      console.log("Compte administrateur créé.");
    }
  } catch (error) {
    console.error("Erreur :", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

createAdmin();
