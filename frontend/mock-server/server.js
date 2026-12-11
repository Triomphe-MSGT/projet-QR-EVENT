/**
 * Faux backend de démonstration (port 3001) alimenté par db.json.
 *
 * Il reproduit les routes /api utilisées par le frontend (mêmes formes de réponse
 * que le vrai backend) pour lancer l'application en local sans MongoDB ni clés.
 * Les données sont gardées en mémoire : chaque redémarrage repart de db.json.
 *
 * Lancement : npm run mock            (faux backend seul)
 *             npm run dev:mock        (faux backend + frontend)
 * Comptes : voir db.json (mot de passe commun : Demo1234!)
 */
/* global process, Buffer */
import http from "node:http";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import QRCode from "qrcode";

const PORT = Number(process.env.MOCK_PORT || 3001);
const here = path.dirname(fileURLToPath(import.meta.url));
const db = JSON.parse(readFileSync(path.join(here, "..", "db.json"), "utf8"));

// --- Préparation des données -------------------------------------------------------
const DAY = 24 * 60 * 60 * 1000;
const dateFromOffset = (days, time = "10:00") => {
  const d = new Date();
  const [h, m] = time.split(":").map(Number);
  d.setHours(h || 10, m || 0, 0, 0);
  return new Date(d.getTime() + days * DAY).toISOString();
};
for (const e of db.events) {
  if (e.startDate === undefined) e.startDate = dateFromOffset(e.decalageJours ?? 7, e.time);
  e.type = e.format;
  e.createdAt = e.createdAt || new Date(Date.now() - 2 * DAY).toISOString();
}

const byId = (list, id) => list.find((x) => x._id === String(id));
const withId = (o) => (o ? { ...o, id: o._id } : o);
const publicUser = (u) => {
  if (!u) return null;
  const { password: _hidden, ...rest } = u;
  return withId({ ...rest, participatedEvents: db.inscriptions.filter((i) => i.participant === u._id).map((i) => i.event) });
};
const pick = (o, fields) => (o ? Object.fromEntries(["_id", ...fields].map((f) => [f, o[f]])) : null);

/** Événement « peuplé » comme le fait Mongoose (organizer, category, participants). */
const populate = (e, { participants = false } = {}) => withId({
  ...e,
  organizer: pick(byId(db.users, e.organizer), ["nom", "email"]),
  category: pick(byId(db.categories, e.category), ["name", "icon", "emoji"]),
  participants: participants
    ? e.participants.map((id) => pick(byId(db.users, id), ["nom", "email", "role", "sexe", "profession"])).filter(Boolean)
    : e.participants,
});

const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const lastDay = (e) => new Date(e.endDate && new Date(e.endDate) > new Date(e.startDate) ? e.endDate : e.startDate);
const upcomingPublic = () => db.events
  .filter((e) => e.visibility !== "private" && lastDay(e) >= startOfToday())
  .sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
const pastPublic = () => db.events
  .filter((e) => e.visibility !== "private" && lastDay(e) < startOfToday())
  .sort((a, b) => new Date(b.startDate) - new Date(a.startDate));

const qrImage = (token) => QRCode.toDataURL(JSON.stringify({ token }));

// --- Outils HTTP ---------------------------------------------------------------------
const send = (res, status, body) => {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...CORS });
  res.end(body === undefined ? "" : JSON.stringify(body));
};
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, PATCH, OPTIONS",
};

/** Lit le corps : JSON, ou champs texte d'un formulaire multipart (FormData). */
const readBody = (req) => new Promise((resolve) => {
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    const raw = Buffer.concat(chunks).toString("utf8");
    const type = req.headers["content-type"] || "";
    if (type.includes("application/json")) { try { return resolve(JSON.parse(raw || "{}")); } catch { return resolve({}); } }
    if (type.includes("multipart/form-data")) {
      const fields = {};
      for (const m of raw.matchAll(/name="([^"]+)"\r\n\r\n([\s\S]*?)\r\n--/g)) fields[m[1]] = m[2];
      return resolve(fields);
    }
    resolve({});
  });
});

/** Jeton de démonstration : « demo.<id utilisateur> ». */
const currentUser = (req) => {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  return token.startsWith("demo.") ? byId(db.users, token.slice(5)) : null;
};
const tokenFor = (u) => `demo.${u._id}`;

// --- Routes ----------------------------------------------------------------------------
const routes = [];
const route = (method, pattern, handler, { auth = false } = {}) => {
  const keys = [];
  const regex = new RegExp("^" + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return "([^/]+)"; }) + "/?$");
  routes.push({ method, regex, keys, handler, auth });
};

// Authentification
route("POST", "/api/auth/login", async (req, res, { body }) => {
  const u = db.users.find((x) => x.email === body.email);
  if (!body.email || !body.password) return send(res, 400, { message: "Email et mot de passe requis." });
  if (!u) return send(res, 401, { message: "Utilisateur introuvable." });
  if (u.password !== body.password) return send(res, 401, { message: "Mot de passe incorrect." });
  send(res, 200, { message: "Connexion réussie", token: tokenFor(u), user: publicUser(u) });
});
route("POST", "/api/auth/register", async (req, res, { body }) => {
  if (!body.nom || !body.email || !body.password) return send(res, 400, { message: "Champs obligatoires manquants." });
  if (db.users.some((x) => x.email === body.email)) return send(res, 400, { message: "Email déjà utilisé." });
  const u = { _id: `u-${randomBytes(4).toString("hex")}`, nom: body.nom, email: body.email, password: body.password, role: body.role || "Participant", sexe: body.sexe, profession: body.profession, phone: body.phone, image: "" };
  db.users.push(u);
  send(res, 201, { message: "Inscription réussie", token: tokenFor(u), user: publicUser(u) });
});
route("POST", "/api/auth/google", async (req, res) => send(res, 501, { message: "Connexion Google indisponible en mode démo." }));

// Utilisateur connecté
route("GET", "/api/users/me", (req, res, { user }) => send(res, 200, publicUser(user)), { auth: true });
route("GET", "/api/users/me/events", async (req, res, { user }) => {
  const organized = db.events.filter((e) => e.organizer === user._id).map((e) => populate(e, { participants: true }));
  const participated = [];
  for (const i of db.inscriptions.filter((x) => x.participant === user._id)) {
    const e = byId(db.events, i.event);
    if (!e) continue;
    participated.push({ id: e._id, name: e.name, startDate: e.startDate, city: e.city, imageUrl: e.imageUrl,
      category: pick(byId(db.categories, e.category), ["name", "emoji"]), qrCodeToken: i.qrCodeToken, qrCodeImage: await qrImage(i.qrCodeToken) });
  }
  send(res, 200, { organized, participated });
}, { auth: true });

// Événements
route("GET", "/api/events", (req, res, { query }) => {
  const all = upcomingPublic().map((e) => populate(e));
  if (!query.has("page") && !query.has("limit")) return send(res, 200, all);
  // Pagination simple (les filtres ne sont appliqués que par le vrai serveur)
  const page = Math.max(1, Number(query.get("page")) || 1);
  const limit = Math.min(60, Math.max(1, Number(query.get("limit")) || 12));
  const items = all.slice((page - 1) * limit, page * limit);
  return send(res, 200, { items, total: all.length, page, limit, hasMore: page * limit < all.length });
});
route("GET", "/api/events/past", (req, res) => send(res, 200, pastPublic().map((e) => populate(e))));
route("GET", "/api/events/cities", (req, res) => send(res, 200, [...new Set(upcomingPublic().map((e) => e.city?.trim()).filter(Boolean))].sort()));
route("GET", "/api/events/organizer/me", (req, res, { user }) =>
  send(res, 200, db.events.filter((e) => e.organizer === user._id).map((e) => populate(e, { participants: true }))), { auth: true });
route("GET", "/api/events/:id", (req, res, { params }) => {
  const e = byId(db.events, params.id);
  return e ? send(res, 200, populate(e, { participants: true })) : send(res, 404, { error: "Événement non trouvé." });
});
route("POST", "/api/events/:id/register", async (req, res, { params, user }) => {
  const e = byId(db.events, params.id);
  if (!e) return send(res, 404, { error: "Événement non trouvé." });
  if (e.participants.includes(user._id)) return send(res, 400, { error: "Vous êtes déjà inscrit." });
  if (e.price > 0) return send(res, 402, { error: "Cet événement est payant : le billet s'obtient après paiement." });
  e.participants.push(user._id);
  let qrCode = null;
  if (e.qrOption) {
    const token = randomBytes(16).toString("hex");
    db.inscriptions.push({ _id: `i-${token.slice(0, 6)}`, event: e._id, participant: user._id, qrCodeToken: token, isValidated: false });
    qrCode = await qrImage(token);
  }
  send(res, 201, { message: "Inscription réussie", qrCode });
}, { auth: true });
// --- Paiement simulé (aucun argent réel) : le guichet renvoie directement sur la page de retour.
const mockPayments = new Map();
route("POST", "/api/payments/checkout/:eventId", async (req, res, { params, user }) => {
  const e = byId(db.events, params.eventId);
  if (!e) return send(res, 404, { error: "Événement introuvable." });
  if (!(e.price > 0)) return send(res, 400, { error: "Cet événement est gratuit : inscrivez-vous directement." });
  if (e.participants.includes(user._id)) return send(res, 409, { error: "Vous avez déjà un billet pour cet événement." });
  const tx = `MOCK${Date.now()}`;
  const token = randomBytes(16).toString("hex");
  e.participants.push(user._id);
  db.inscriptions.push({ _id: `i-${token.slice(0, 6)}`, event: e._id, participant: user._id, qrCodeToken: token, isValidated: false });
  mockPayments.set(tx, { user: user._id, event: e, token });
  send(res, 201, { transactionId: tx, paymentUrl: `/paiement/retour?tx=${tx}`, amount: e.price, currency: "XAF" });
}, { auth: true });
route("GET", "/api/payments/event/:eventId/revenue", (req, res, { params }) => {
  const sold = [...mockPayments.values()].filter((p) => p.event._id === params.eventId);
  send(res, 200, { ticketsSold: sold.length, total: sold.reduce((t, p) => t + p.event.price, 0), currency: "XAF" });
}, { auth: true });
route("GET", "/api/payments/:tx", async (req, res, { params, user }) => {
  const p = mockPayments.get(params.tx);
  if (!p || p.user !== user._id) return send(res, 404, { error: "Paiement introuvable." });
  send(res, 200, { transactionId: params.tx, status: "ACCEPTED", ticketIssued: true, amount: p.event.price, currency: "XAF",
    eventId: p.event._id, eventName: p.event.name, qrCode: await qrImage(p.token) });
}, { auth: true });
route("DELETE", "/api/events/:id/register", (req, res, { params, user }) => {
  const e = byId(db.events, params.id);
  if (e) e.participants = e.participants.filter((p) => p !== user._id);
  db.inscriptions = db.inscriptions.filter((i) => !(i.event === params.id && i.participant === user._id));
  send(res, 204);
}, { auth: true });
route("POST", "/api/events/:id/like", (req, res, { params, user }) => {
  const e = byId(db.events, params.id);
  if (!e) return send(res, 404, { error: "Événement non trouvé." });
  e.likes = e.likes.includes(user._id) ? e.likes.filter((x) => x !== user._id) : [...e.likes, user._id];
  send(res, 200, { likes: e.likes });
}, { auth: true });
route("POST", "/api/events/validate-qr", async (req, res, { body, user }) => {
  let token = body.qrCodeToken;
  try { token = JSON.parse(token).token || token; } catch { /* jeton brut */ }
  const i = db.inscriptions.find((x) => x.qrCodeToken === token);
  if (!i) return send(res, 404, { error: "QR Code/inscription introuvable." });
  const e = byId(db.events, i.event);
  if (e.name !== body.eventName) return send(res, 400, { error: "QR code pour un autre événement." });
  if (e.organizer !== user._id && user.role !== "Administrateur") return send(res, 403, { error: "Non autorisé à valider pour cet événement." });
  if (i.isValidated) return send(res, 409, { error: "QR code déjà utilisé." });
  i.isValidated = true;
  const p = byId(db.users, i.participant);
  send(res, 200, { message: "QR code validé", participant: { id: p._id, nom: p.nom, email: p.email, profession: p.profession }, event: { id: e._id, name: e.name } });
}, { auth: true });

// Catégories
const categoryWithEvents = (c) => c && withId({ ...c, events: db.events.filter((e) => e.category === c._id && e.visibility !== "private").map((e) => populate(e)) });
// Géocodage simplifié : coordonnées fixes des villes de démonstration
const CITY_COORDS = { douala: [9.7043, 4.0511], "yaoundé": [11.5021, 3.848], yaounde: [11.5021, 3.848], bafoussam: [10.4176, 5.4778], dschang: [10.0532, 5.4446] };
route("GET", "/api/geocode", (req, res, { query }) => {
  const q = String(query?.get("q") || "").toLowerCase();
  const city = Object.keys(CITY_COORDS).find((c) => q.includes(c));
  send(res, 200, city ? [{ geometry: { type: "Point", coordinates: CITY_COORDS[city] } }] : []);
});
route("GET", "/api/categories", (req, res) => send(res, 200, db.categories.map((c) => withId({ ...c, events: db.events.filter((e) => e.category === c._id).map((e) => e._id) }))));
route("GET", "/api/categories/name/:name", (req, res, { params }) => {
  const c = db.categories.find((x) => x.name === decodeURIComponent(params.name));
  return c ? send(res, 200, categoryWithEvents(c)) : send(res, 404, { error: "Catégorie non trouvée" });
});
route("GET", "/api/categories/id/:id", (req, res, { params }) => {
  const c = byId(db.categories, params.id);
  return c ? send(res, 200, categoryWithEvents(c)) : send(res, 404, { error: "Catégorie non trouvée" });
});

// Tableau de bord et notifications
route("GET", "/api/dashboard/organizer-stats", (req, res, { user }) => {
  const ids = db.events.filter((e) => e.organizer === user._id).map((e) => e._id);
  const ins = db.inscriptions.filter((i) => ids.includes(i.event));
  send(res, 200, { totalEvents: ids.length, totalRegistrations: ins.length, qrValidated: ins.filter((i) => i.isValidated).length });
}, { auth: true });
// Création, modification et suppression d'événements (en mémoire, perdues au redémarrage)
const EVENT_FIELDS = ["name", "description", "startDate", "endDate", "time", "city", "neighborhood", "country", "format", "visibility", "category"];
const readEvent = (body) => {
  const e = Object.fromEntries(EVENT_FIELDS.filter((f) => body[f] !== undefined && body[f] !== "").map((f) => [f, body[f]]));
  if (body.price !== undefined) e.price = Number(body.price) || 0;
  if (body.qrOption !== undefined) e.qrOption = body.qrOption === true || body.qrOption === "true";
  if (e.startDate) e.startDate = new Date(`${e.startDate.slice(0, 10)}T${body.time || "10:00"}:00`).toISOString();
  if (e.format) e.type = e.format;
  return e;
};
route("POST", "/api/events", (req, res, { body, user }) => {
  if (!body.name || !body.category) return send(res, 400, { error: "Nom et catégorie obligatoires." });
  const event = { _id: `e-${Date.now()}`, visibility: "public", price: 0, participants: [], likes: [], imageUrl: "", createdAt: new Date().toISOString(), ...readEvent(body), organizer: user._id };
  db.events.push(event);
  send(res, 201, withId(event));
}, { auth: true });
route("PUT", "/api/events/:id", (req, res, { params, body, user }) => {
  const event = byId(db.events, params.id);
  if (!event) return send(res, 404, { error: "Événement introuvable" });
  if (event.organizer !== user._id && user.role !== "Administrateur") return send(res, 403, { error: "Action non autorisée" });
  Object.assign(event, readEvent(body));
  send(res, 200, populate(event));
}, { auth: true });
route("DELETE", "/api/events/:id", (req, res, { params }) => {
  db.events = db.events.filter((e) => e._id !== params.id);
  send(res, 204);
}, { auth: true });
route("POST", "/api/categories/check-similarity", (req, res, { body }) => {
  const name = String(body.name || "").toLowerCase().slice(0, 4);
  send(res, 200, { similar: name ? db.categories.filter((c) => c.name.toLowerCase().startsWith(name)).map(withId) : [] });
}, { auth: true });
route("POST", "/api/categories", (req, res, { body }) => {
  const category = { _id: `c-${Date.now()}`, name: body.name, icon: body.icon || "Zap", description: body.description || "" };
  db.categories.push(category);
  send(res, 201, withId(category));
}, { auth: true });

// Administration (lecture seule en mode démo)
route("GET", "/api/dashboard/admin-stats", (req, res) => {
  const total = db.events.length;
  send(res, 200, { totalEvents: total, totalRegistrations: db.inscriptions.length, qrValidated: db.inscriptions.filter((i) => i.isValidated).length, avgPerEvent: total ? db.inscriptions.length / total : 0 });
}, { auth: true });
route("GET", "/api/users", (req, res) => send(res, 200, db.users.map(publicUser)), { auth: true });
route("GET", "/api/users/search", (req, res, { query }) => {
  const q = String(query.get("q") || query.get("query") || "").toLowerCase();
  send(res, 200, db.users.filter((u) => (u.nom + " " + u.email).toLowerCase().includes(q)).map(publicUser));
}, { auth: true });
route("GET", "/api/notifications", (req, res) => send(res, 200, []), { auth: true });

// --- Serveur -----------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204);
  const url = new URL(req.url, `http://localhost:${PORT}`);
  for (const r of routes) {
    const m = r.method === req.method && url.pathname.match(r.regex);
    if (!m) continue;
    const params = Object.fromEntries(r.keys.map((k, i) => [k, m[i + 1]]));
    const user = currentUser(req);
    if (r.auth && !user) return send(res, 401, { error: "Utilisateur non authentifié" });
    const body = ["POST", "PUT", "PATCH"].includes(req.method) ? await readBody(req) : {};
    try {
      return await r.handler(req, res, { params, body, user, query: url.searchParams });
    } catch (err) {
      console.error(err);
      return send(res, 500, { error: "Erreur du serveur de démonstration" });
    }
  }
  // Socket.IO et autres routes non simulées
  if (url.pathname.startsWith("/socket.io")) { res.writeHead(404, CORS); return res.end(); }
  send(res, 501, { error: `Route non disponible en mode démo : ${req.method} ${url.pathname}` });
});

server.listen(PORT, () => {
  console.log(`Faux backend QR-Event (données de db.json) : http://localhost:${PORT}/api`);
  console.log("Comptes de démonstration (mot de passe : Demo1234!) :");
  for (const u of db.users) console.log(`  - ${u.role.padEnd(15)} ${u.email}`);
});
