/** Adresse publique du site, pour les liens dans les e-mails et rappels. */
const DEFAULT_URL = "https://projet-qr-event-uzrp.onrender.com";

const siteUrl = () => (process.env.FRONTEND_URL || process.env.PUBLIC_URL || DEFAULT_URL).replace(/\/+$/, "");

module.exports = { siteUrl };
