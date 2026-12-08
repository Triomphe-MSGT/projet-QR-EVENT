/**
 * Envoie un e-mail de test avec la configuration Brevo du .env, et affiche la réponse exacte.
 * Usage : node scripts/test-email.js destinataire@exemple.com
 */
require("dotenv").config();
const { sendEmail, getEmailStatus } = require("../services/emailService");

const to = process.argv[2];
if (!to) {
  console.error("Usage : node scripts/test-email.js destinataire@exemple.com");
  process.exit(1);
}

(async () => {
  console.log("Configuration :", getEmailStatus());
  try {
    const res = await sendEmail(to, "Test QR-Event", "Si vous lisez ce message, l'envoi d'e-mails fonctionne.");
    console.log(res ? `Envoyé (ID Brevo : ${res.messageId}). Regardez aussi dans les spams.` : "Mode simulé : rien n'a été envoyé (clé ou expéditeur manquant).");
  } catch (err) {
    const d = err.response?.data || {};
    console.error(`Échec : ${err.response?.status || ""} ${d.code || ""} ${d.message || err.message}`);
    if (/not enabled|unauthori[sz]ed|unrecognised ip/i.test(`${d.code} ${d.message}`)) {
      console.error("→ Clé API refusée : créez une nouvelle clé API (pas une clé SMTP) dans Brevo, et vérifiez la restriction d'adresses IP.");
    }
    if (/sender/i.test(d.message || "")) console.error("→ Expéditeur non validé : ajoutez et validez BREVO_SENDER_EMAIL dans Brevo (Expéditeurs).");
    process.exitCode = 1;
  }
})();
