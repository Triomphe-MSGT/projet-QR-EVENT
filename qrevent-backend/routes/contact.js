/** POST /api/contact — formulaire « Nous contacter » : e-mail à CONTACT_EMAIL, sinon aux administrateurs. */
const express = require("express");
const User = require("../models/user");
const { sendEmail } = require("../services/emailService");
const { buildSimpleEmail } = require("../templates/simpleEmail");
const { normalizeEmail } = require("../utils/contact");
const { HttpError, badRequest } = require("../utils/httpError");
const { rateLimit } = require("../utils/rateLimit");
const logger = require("../utils/logger");

const router = express.Router();
const SUBJECTS = {
  billet: "Un billet",
  evenement: "Un événement",
  compte: "Mon compte",
  organisateur: "Devenir organisateur",
  donnees: "Mes données personnelles",
  autre: "Autre question",
};

const recipients = async () => {
  if (process.env.CONTACT_EMAIL) return process.env.CONTACT_EMAIL;
  const admins = await User.find({ role: "Administrateur" }).select("email").lean();
  return (admins || []).map((a) => a.email).filter(Boolean).join(",");
};

router.post("/", rateLimit({ name: "contact", windowMs: 60 * 60 * 1000, max: 5 }), async (req, res) => {
  const body = req.body || {};
  // Champ invisible rempli : c'est un robot, on fait semblant d'accepter
  if (body.website) return res.status(201).json({ message: "Message envoyé." });

  const name = String(body.name || "").trim().replace(/\s+/g, " ").slice(0, 100);
  const email = normalizeEmail(body.email);
  const message = String(body.message || "").trim().slice(0, 3000);
  const subject = Object.hasOwn(SUBJECTS, body.subject) ? SUBJECTS[body.subject] : null;
  if (name.length < 2) throw badRequest("Indiquez votre nom.");
  if (!email) throw badRequest("Adresse e-mail invalide.");
  if (!subject) throw badRequest("Choisissez un sujet.");
  if (message.length < 10) throw badRequest("Écrivez votre message (10 caractères au moins).");

  const mail = buildSimpleEmail({
    title: `Message : ${subject}`,
    lines: [`De : ${name} (${email})`, ...message.split(/\n+/), "Répondez à cet e-mail pour lui écrire directement."],
  });
  try {
    const to = await recipients();
    if (!to) throw new Error("aucun destinataire (CONTACT_EMAIL)");
    await sendEmail(to, `[QR-Event] ${subject} : ${name}`, mail.text, mail.html, { replyTo: email });
  } catch (err) {
    logger.error("Formulaire de contact :", err.message);
    throw new HttpError(502, "Votre message n'a pas pu être envoyé. Réessayez dans quelques minutes.");
  }
  return res.status(201).json({ message: "Message envoyé." });
});

module.exports = router;
