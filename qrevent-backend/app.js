const express = require("express");
const { sanitizeInput } = require("./utils/sanitizeInput");
const { ensureBaseCategories } = require("./utils/baseCategories");
const { ensureSlugs, isSlug, isObjectId } = require("./utils/eventSlug");
const Category = require("./models/category");
require("express-async-errors");
const app = express();
// Ne pas annoncer la technologie du serveur
app.disable("x-powered-by");
const cors = require("cors");
const path = require("path");
const mongoose = require("mongoose");
const config = require("./utils/config");
const logger = require("./utils/logger");
const middleware = require("./utils/middleware");
const Event = require("./models/event");
const Invitation = require("./models/invitation");
const { injectMeta, eventMeta, defaultMeta, readIndexHtml } = require("./utils/seoMeta");

const { siteUrl } = require("./utils/publicUrl");
const DIST_DIR = path.join(__dirname, "dist");

const usersRouter = require("./routes/users");
const eventsRouter = require("./routes/events");
const categoriesRouter = require("./routes/categories");
const dashboardRouter = require("./routes/dashboard");
const geocodeRoutes = require("./routes/geocode");
const notificationsRouter = require("./routes/notifications");
const paymentsRouter = require("./routes/payments");
const invitationsRouter = require("./routes/invitations");

// On ne journalise pas l'adresse complète : elle contient les identifiants de la base
logger.info("connecting to MongoDB", config.MONGODB_URI.replace(/\/\/[^@]*@/, "//***@"));
mongoose.set("strictQuery", false);
mongoose
  .connect(config.MONGODB_URI)
  .then(async () => {
    logger.info("connected to MongoDB");
    // Catégories de base : créées une fois si elles manquent (aucune modification sinon)
    const created = await ensureBaseCategories(Category).catch((err) => logger.error("catégories de base :", err.message));
    if (created) logger.info(`catégories de base créées : ${created}`);
    const named = await ensureSlugs(Event).catch((err) => logger.error("adresses des événements :", err.message));
    if (named) logger.info(`adresses lisibles créées : ${named}`);
  })
  .catch((err) => logger.error("error connecting to MongoDB:", err.message));

// Render (et la plupart des hébergeurs) passent par un proxy : nécessaire pour req.protocol = https
app.set("trust proxy", 1);

// En-têtes de sécurité (sans dépendance) :
//  - HSTS : le navigateur reste en HTTPS ;
//  - nosniff : un fichier n'est pas interprété autrement que son type ;
//  - DENY / frame-ancestors : le site ne peut pas être affiché dans la page d'un autre (clickjacking) ;
//  - Permissions-Policy : caméra (scan des billets) et position pour ce site seulement ;
//  - COOP « allow-popups » : la fenêtre de connexion Google continue de fonctionner.
app.use((req, res, next) => {
  res.set({
    "Strict-Transport-Security": "max-age=15552000; includeSubDomains",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Content-Security-Policy": "frame-ancestors 'none'",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(self), geolocation=(self), microphone=()",
    "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
  });
  next();
});
// Fichiers cachés (/.env, /.git…) : 404 franc, jamais la page d'accueil
app.use((req, res, next) => (/(^|\/)\.(?!well-known)/.test(req.path) ? res.status(404).end() : next()));
// Jeton dans l'en-tête Authorization (pas de cookie) : l'API peut répondre à toutes les origines,
// y compris l'application Android (https://localhost)
app.use(cors());
// On garde le corps brut : nécessaire pour vérifier la signature des webhooks de paiement.
app.use(express.json({ limit: "1mb", verify: (req, res, buf) => { req.rawBody = buf; } }));
// Retire les opérateurs MongoDB ($ne, $gt…) envoyés par les clients : anti-injection
app.use(sanitizeInput);
// Messages des réponses dans la langue de l'application (en-tête Accept-Language)
app.use(require("./utils/i18n").translateResponses);
// Vérification de disponibilité (ping anti-mise en veille, supervision). Ne touche pas la base.
app.get("/api/health", (req, res) =>
  res.json({ status: "ok", uptime: Math.round(process.uptime()), email: require("./services/emailService").getEmailStatus?.() ?? null })
);

// index: false → "/" passe par le rendu ci-dessous, avec ses balises de partage.
// Les fichiers de /assets portent une empreinte dans leur nom (ils changent à chaque version) :
// le navigateur peut les garder un an, la page, elle, est toujours revérifiée.
app.use(express.static("dist", {
  index: false,
  setHeaders: (res, filePath) => {
    if (/[\\/]assets[\\/]/.test(filePath)) res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  },
}));

app.use("/api/users", usersRouter);
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use("/api/events", eventsRouter);
app.use("/api/categories", categoriesRouter);
app.use("/api/auth", require("./routes/auth"));
app.use("/api/dashboard", dashboardRouter);
app.use("/api/geocode", geocodeRoutes);
app.use("/api/notifications", notificationsRouter);
app.use("/api/payments", paymentsRouter);
app.use("/api/invitations", invitationsRouter);
app.use("/api/contact", require("./routes/contact"));
app.use("/api/trust", require("./routes/trust"));
app.use("/api/relay", require("./routes/relay"));

// Retour du guichet de paiement : un fournisseur peut y revenir en POST ; la page React
// ne se charge qu'en GET, on redirige donc vers la même adresse en GET.
app.post("/paiement/retour", (req, res) => {
  const tx = String(req.query.tx || req.query.trxref || "").replace(/[^A-Za-z0-9]/g, "");
  res.redirect(303, `/paiement/retour${tx ? `?tx=${tx}` : ""}`);
});

// --- Gestion du Routing Frontend (SPA) ---
// Pour toute requête qui n'est PAS une API (ne commence pas par /api)
// et qui n'a pas été servie par express.static (fichiers statiques),
// on renvoie index.html pour laisser le React Router gérer l'affichage.
// Les robots de WhatsApp, Facebook et Google n'exécutent pas React : on écrit dans
// le HTML le titre, la description et l'image de l'événement partagé.
const SHARE_BOTS = /whatsapp|facebookexternalhit|facebot|twitterbot|telegrambot|linkedinbot|slackbot|discordbot|googlebot|bingbot/i;
const BOT_HTML = '<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8" /><title></title><meta name="description" content="" /></head><body></body></html>';
app.get("*", async (req, res, next) => {
  if (req.path.startsWith("/api") || req.path.startsWith("/uploads")) {
    return next();
  }
  // Fichier absent (ex. ancien fichier d'une version précédente) : vrai 404, jamais la page HTML,
  // sinon le navigateur essaie d'exécuter la page comme du code et l'appli reste blanche.
  if (req.path.startsWith("/assets/") || /\.[A-Za-z0-9]{1,8}$/.test(req.path)) {
    return next();
  }
  // Site hébergé ailleurs (Vercel, FRONTEND_URL) : les liens de partage portent son adresse
  const hostUrl = `${req.protocol}://${req.get("host")}`;
  const baseUrl = process.env.FRONTEND_URL ? siteUrl() : hostUrl;
  let html = readIndexHtml(DIST_DIR);
  if (!html) {
    if (baseUrl === hostUrl) return next();
    // Pas de site sur ce serveur : les visiteurs vont sur le site, les robots reçoivent les balises
    if (!SHARE_BOTS.test(req.get("user-agent") || "")) return res.redirect(302, `${baseUrl}${req.originalUrl}`);
    html = BOT_HTML;
  }

  const url = `${baseUrl}${req.path}`;
  let meta = defaultMeta({ baseUrl, url });

  const SHARE_FIELDS = "name slug description startDate endDate time city price imageUrl visibility inviteToken format hidden";
  try {
    const eventMatch = req.path.match(/^\/events\/([A-Za-z0-9-]+)\/?$/);
    const inviteMatch = req.path.match(/^\/i\/([A-Za-z0-9_-]{8,40})\/?$/);
    if (eventMatch) {
      const ref = eventMatch[1];
      const found = isObjectId(ref) ? Event.findById(ref) : isSlug(ref) ? Event.findOne({ slug: ref }) : null;
      const event = found && (await found.select(SHARE_FIELDS).lean());
      // Événement privé : aperçu seulement avec le lien secret (?k=…)
      const k = String(req.query.k || "");
      if (event && !event.hidden && (event.visibility !== "private" || (k && k === event.inviteToken))) {
        const pageUrl = `${baseUrl}/events/${event.slug || ref}`;
        meta = eventMeta(event, { baseUrl, url: k ? `${pageUrl}?k=${encodeURIComponent(k)}` : pageUrl, invited: event.visibility === "private" });
      }
    } else if (inviteMatch) {
      const invitation = await Invitation.findOne({ token: inviteMatch[1] }).select("event").lean();
      const event = invitation && (await Event.findById(invitation.event).select(SHARE_FIELDS).lean());
      if (event) meta = eventMeta(event, { baseUrl, url, invited: true });
    }
  } catch (err) {
    logger.error("Balises de partage indisponibles :", err.message);
  }
  res.set("Content-Type", "text/html; charset=utf-8").send(injectMeta(html, meta));
});

app.use(middleware.unknownEndpoint);
app.use(middleware.errorHandler);

module.exports = app;
