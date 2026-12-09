/**
 * Événements relayés : recherche et import (administrateur), intérêt des visiteurs,
 * lien « ne plus recevoir / retirer » pour l'organisateur.
 */
const relay = require("../services/relayService");
const discovery = require("../services/eventDiscovery");
const { badRequest } = require("../utils/httpError");

/** GET /api/relay/admin/status — clés configurées ? */
const adminStatus = async (req, res) => {
  res.json(discovery.status());
};

/** POST /api/relay/admin/discover { city?, query? } — recherche en ligne, puis vérification des doublons. */
const adminDiscover = async (req, res) => {
  const { candidates, stats } = await discovery.discover({ city: req.body?.city, query: req.body?.query });
  res.json({ candidates: await relay.reviewCandidates(candidates), stats });
};

/** POST /api/relay/admin/extract-text { text } — texte d'un PDF importé → propositions (IA). */
const adminExtractText = async (req, res) => {
  const text = String(req.body?.text || "");
  if (text.trim().length < 20) throw badRequest("Le document ne contient pas de texte lisible.");
  const candidates = await discovery.extractFromText(text.slice(0, 90000));
  res.json({ candidates: await relay.reviewCandidates(candidates) });
};

/** POST /api/relay/admin/review { candidates } — lignes d'un CSV/Excel → contrôle (erreurs, doublons). */
const adminReview = async (req, res) => {
  const candidates = Array.isArray(req.body?.candidates) ? req.body.candidates : [];
  res.json({ candidates: await relay.reviewCandidates(candidates) });
};

/** POST /api/relay/admin/publish { candidates, contactVerified } */
const adminPublish = async (req, res) => {
  const result = await relay.publish({
    candidates: req.body?.candidates,
    admin: req.user,
    contactVerified: req.body?.contactVerified === true,
  });
  res.status(201).json(result);
};

/** POST /api/events/:id/interest — « Je suis intéressé » : compte et renvoie le lien de l'annonce. */
const interest = async (req, res) => {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) throw badRequest("ID d'événement invalide.");
  const result = await relay.recordInterest({
    eventId: req.params.id,
    user: req.user,
    ip: req.ip,
    userAgent: req.get("user-agent") || "",
    visitorId: req.get("x-visitor-id") || "",
  });
  res.json(result);
};

/** POST /api/events/:id/contact — écrit à l'organisateur d'un événement relayé, au nom de l'utilisateur connecté. */
const contact = async (req, res) => {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) throw badRequest("ID d'événement invalide.");
  res.json(await relay.contactOrganizer({ eventId: req.params.id, user: req.user, visitorId: req.get("x-visitor-id") || "" }));
};

/** GET /api/relay/:token — page de l'organisateur (depuis l'e-mail). */
const tokenInfo = async (req, res) => {
  res.json(await relay.tokenInfo(req.params.token));
};

/** POST /api/relay/:token { action: "stop" | "resume" | "remove" } */
const tokenAction = async (req, res) => {
  res.json(await relay.tokenAction(req.params.token, req.body?.action));
};

module.exports = { adminStatus, adminDiscover, adminExtractText, adminReview, adminPublish, interest, contact, tokenInfo, tokenAction };
