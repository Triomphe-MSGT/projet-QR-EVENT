/** Adresse publique du site, pour les liens dans les e-mails et rappels. */
const DEFAULT_URL = "https://projet-qr-event-uzrp.onrender.com";

const isLocal = (url) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(url);
// RENDER est défini automatiquement par l'hébergeur
const isDeployed = () => Boolean(process.env.RENDER) || process.env.NODE_ENV === "production";

/** En ligne, une adresse « localhost » mal configurée est ignorée : personne ne pourrait ouvrir le lien. */
const siteUrl = () => {
  const url = [process.env.FRONTEND_URL, process.env.PUBLIC_URL].find((u) => u && !(isDeployed() && isLocal(u)));
  return (url || DEFAULT_URL).replace(/\/+$/, "");
};

module.exports = { siteUrl };
