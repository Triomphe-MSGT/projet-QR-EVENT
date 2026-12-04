// Invitations aux événements privés : liste d'invités, demandes, réponse de l'invité (sans compte).
const mongoose = require("mongoose");
const Event = require("../models/event");
const Invitation = require("../models/invitation");
const qrCodeService = require("../services/qrCodeService");
const access = require("../services/accessService");
const { notifyUser, runInBackground } = require("../services/notificationService");
const { sendEmail } = require("../services/emailService");
const { buildSimpleEmail } = require("../templates/simpleEmail");
const { normalizePhone, normalizeEmail, detectPlatform } = require("../utils/contact");
const { eventStart, eventEnd, joinWindow, hasVenue, isOnline } = require("../utils/eventTime");
const { siteUrl } = require("../utils/publicUrl");
const { badRequest, unauthorized, forbidden, notFound, conflict } = require("../utils/httpError");
const logger = require("../utils/logger");

const MAX_GUESTS_PER_IMPORT = 2000;
const LIST_FIELDS = "-qrCodeImage -companions.qrCodeImage";
const MAX_PLUS_ONES = 10;

const toPlusOnes = (value) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), MAX_PLUS_ONES) : 0;
};

/** Billet QR d'un accompagnant (« Accompagnant de Marie »). */
const companionTicket = async (event, invitation, name) => {
  const label = name || `Accompagnant de ${invitation.name}`;
  const { qrCodeImage, token } = await qrCodeService.generateQRCodeForInscription(
    { nom: label, accompagnantDe: invitation.name },
    event,
    { _id: invitation._id }
  );
  return { name: name || undefined, qrCodeToken: token, qrCodeImage };
};

const requireAuthUser = (req) => {
  if (!req.user || !req.user.id) throw unauthorized();
  return req.user;
};

const assertId = (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw badRequest("ID invalide.");
};

/** Événement géré par l'utilisateur (organisateur ou administrateur), sinon 403/404. */
const loadManagedEvent = async (req) => {
  const user = requireAuthUser(req);
  assertId(req.params.id);
  const event = await Event.findById(req.params.id);
  if (!event) throw notFound("Événement introuvable.");
  if (!access.canManage(user, event)) throw forbidden();
  return { user, event };
};

const invitationUrl = (token) => `${siteUrl()}/i/${token}`;

const formatDay = (event) =>
  eventStart(event)?.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Douala" }) || "";

/** Message d'invitation (le même texte sert à l'e-mail et au bouton WhatsApp du frontend). */
const invitationLines = (event, guest) => {
  const when = [formatDay(event), event.time ? `à ${event.time}` : ""].filter(Boolean).join(" ");
  const where = event.format === "En ligne" ? "en ligne" : [event.neighborhood, event.city].filter(Boolean).join(", ");
  return [
    `Bonjour ${guest.name},`,
    `Vous êtes invité(e) à « ${event.name} »${when ? `, le ${when}` : ""}${where ? ` (${where})` : ""}.`,
    "Confirmez votre présence en un clic : votre billet s'affichera aussitôt, sans création de compte.",
  ];
};

const sendInvitationEmail = async (event, guest) => {
  if (!guest.email) return false;
  const mail = buildSimpleEmail({
    title: `Invitation : ${event.name}`,
    lines: invitationLines(event, guest),
    buttonText: "Répondre à l'invitation",
    buttonUrl: invitationUrl(guest.token),
  });
  await sendEmail(guest.email, `Invitation : ${event.name}`, mail.text, mail.html);
  return true;
};

const summarize = (list) => {
  const summary = { total: list.length, invited: 0, confirmed: 0, declined: 0, requested: 0, refused: 0, checkedIn: 0, joined: 0, companions: 0, people: 0 };
  list.forEach((i) => {
    summary[i.status] = (summary[i.status] || 0) + 1;
    const companions = i.status === "confirmed" ? (i.companions || []).length : 0;
    summary.companions += companions;
    if (i.status === "confirmed") summary.people += 1 + companions;
    if (i.checkedInAt) summary.checkedIn += 1;
    summary.checkedIn += (i.companions || []).filter((c) => c.checkedInAt).length;
    if (i.joinedAt) summary.joined += 1;
  });
  return summary;
};

// --- Organisateur -------------------------------------------------------------------

/** GET /events/:id/invitations */
const listInvitations = async (req, res) => {
  const { event } = await loadManagedEvent(req);
  const invitations = await Invitation.find({ event: event._id }).select(LIST_FIELDS).sort({ createdAt: -1 }).lean();
  res.json({
    invitations: invitations.map((i) => ({ ...i, id: String(i._id), url: invitationUrl(i.token) })),
    summary: summarize(invitations),
    placesLeft: await access.placesLeft(event),
  });
};

/**
 * POST /events/:id/invitations — ajoute des invités (import ou saisie).
 * Body : { guests: [{ name, phone, email }], send: boolean }
 * Les doublons (même numéro ou même e-mail, dans la liste ou déjà invités) sont ignorés.
 */
const addInvitations = async (req, res) => {
  const { event } = await loadManagedEvent(req);
  const input = Array.isArray(req.body?.guests) ? req.body.guests : [];
  if (!input.length) throw badRequest("Aucun invité à ajouter.");
  if (input.length > MAX_GUESTS_PER_IMPORT) throw badRequest(`${MAX_GUESTS_PER_IMPORT} invités maximum par import.`);

  const existing = await Invitation.find({ event: event._id }).select("phone email").lean();
  const seen = new Set(existing.flatMap((i) => [i.phone && `p:${i.phone}`, i.email && `e:${i.email}`]).filter(Boolean));

  const toCreate = [];
  const skipped = [];
  for (const raw of input) {
    const name = String(raw?.name || "").trim().slice(0, 120);
    const phone = normalizePhone(raw?.phone);
    const email = normalizeEmail(raw?.email);
    if (!name || (!phone && !email)) {
      skipped.push({ ...raw, reason: "Nom et numéro ou e-mail requis" });
      continue;
    }
    const keys = [phone && `p:${phone}`, email && `e:${email}`].filter(Boolean);
    if (keys.some((k) => seen.has(k))) {
      skipped.push({ ...raw, reason: "Déjà dans la liste" });
      continue;
    }
    keys.forEach((k) => seen.add(k));
    toCreate.push({
      event: event._id,
      name,
      plusOnes: toPlusOnes(raw?.plusOnes),
      phone: phone || undefined,
      email: email || undefined,
      token: Invitation.newToken(),
      status: "invited",
      source: "organizer",
      invitedAt: new Date(),
    });
  }

  const created = toCreate.length ? await Invitation.insertMany(toCreate) : [];

  if (req.body?.send) {
    runInBackground("e-mails d'invitation", async () => {
      for (const guest of created) {
        if (await sendInvitationEmail(event, guest)) {
          await Invitation.updateOne({ _id: guest._id }, { $set: { lastSentAt: new Date() } });
        }
      }
    });
  }

  res.status(201).json({
    created: created.length,
    withEmail: created.filter((g) => g.email).length,
    skipped,
  });
};

/**
 * PATCH /events/:id/invitations/:invId — Body : { action }
 * approve · refuse · resend · checkin · undo-checkin · edit ({ name, phone, email })
 */
const updateInvitation = async (req, res) => {
  const { user, event } = await loadManagedEvent(req);
  assertId(req.params.invId);
  const invitation = await Invitation.findOne({ _id: req.params.invId, event: event._id });
  if (!invitation) throw notFound("Invitation introuvable.");

  switch (req.body?.action) {
    case "approve":
      if (invitation.status !== "requested") throw badRequest("Cette demande a déjà été traitée.");
      invitation.status = "invited";
      invitation.invitedAt = new Date();
      await invitation.save();
      runInBackground("invitation acceptée", async () => {
        await sendInvitationEmail(event, invitation);
        if (invitation.user) {
          await notifyUser(req.app.get("io"), {
            recipient: invitation.user,
            sender: user.id,
            message: `Votre demande pour « ${event.name} » est acceptée. Confirmez votre présence.`,
            link: `/i/${invitation.token}`,
          });
        }
      });
      break;
    case "refuse":
      if (invitation.status !== "requested") throw badRequest("Cette demande a déjà été traitée.");
      invitation.status = "refused";
      await invitation.save();
      break;
    case "resend":
      if (!["invited", "confirmed"].includes(invitation.status)) throw badRequest("Invitation non envoyable.");
      if (!(await sendInvitationEmail(event, invitation))) throw badRequest("Cet invité n'a pas d'e-mail : envoyez-lui l'invitation par WhatsApp.");
      invitation.lastSentAt = new Date();
      await invitation.save();
      break;
    case "checkin":
      if (invitation.status !== "confirmed") throw badRequest("L'invité n'a pas confirmé sa présence.");
      if (invitation.checkedInAt) throw conflict("Déjà marqué comme entré.");
      invitation.checkedInAt = new Date();
      invitation.checkedInBy = user.id;
      await invitation.save();
      break;
    case "checkin-companions":
      if (invitation.status !== "confirmed") throw badRequest("L'invité n'a pas confirmé sa présence.");
      (invitation.companions || []).forEach((c) => {
        if (!c.checkedInAt) Object.assign(c, { checkedInAt: new Date(), checkedInBy: user.id });
      });
      await invitation.save();
      break;
    case "undo-checkin":
      invitation.checkedInAt = undefined;
      invitation.checkedInBy = undefined;
      (invitation.companions || []).forEach((c) => Object.assign(c, { checkedInAt: undefined, checkedInBy: undefined }));
      await invitation.save();
      break;
    case "edit": {
      const name = String(req.body.name || "").trim();
      if (name) invitation.name = name.slice(0, 120);
      if ("phone" in req.body) invitation.phone = normalizePhone(req.body.phone) || undefined;
      if ("email" in req.body) invitation.email = normalizeEmail(req.body.email) || undefined;
      if ("plusOnes" in req.body) {
        const plusOnes = toPlusOnes(req.body.plusOnes);
        if (plusOnes < (invitation.companions || []).length) {
          throw badRequest(`Cet invité a déjà confirmé ${invitation.companions.length} accompagnant(s) : impossible de descendre en dessous.`);
        }
        invitation.plusOnes = plusOnes;
      }
      if (!invitation.phone && !invitation.email) throw badRequest("Un numéro ou un e-mail est requis.");
      await invitation.save();
      break;
    }
    default:
      throw badRequest("Action inconnue.");
  }
  const out = invitation.toJSON();
  delete out.qrCodeImage;
  out.companions = (out.companions || []).map(({ qrCodeImage: _img, ...c }) => c);
  res.json({ ...out, url: invitationUrl(invitation.token) });
};

/** GET /events/:id/invitations/:invId — avec le billet (image), pour le télécharger ou l'envoyer. */
const getInvitation = async (req, res) => {
  const { event } = await loadManagedEvent(req);
  assertId(req.params.invId);
  const invitation = await Invitation.findOne({ _id: req.params.invId, event: event._id }).lean();
  if (!invitation) throw notFound("Invitation introuvable.");
  res.json({ ...invitation, id: String(invitation._id), url: invitationUrl(invitation.token) });
};

/** DELETE /events/:id/invitations/:invId */
const deleteInvitation = async (req, res) => {
  const { event } = await loadManagedEvent(req);
  assertId(req.params.invId);
  const deleted = await Invitation.findOneAndDelete({ _id: req.params.invId, event: event._id });
  if (!deleted) throw notFound("Invitation introuvable.");
  res.status(204).end();
};

/** POST /events/:id/invitations/remind — relance par e-mail les invités sans réponse. */
const remindInvitations = async (req, res) => {
  const { event } = await loadManagedEvent(req);
  const pending = await Invitation.find({ event: event._id, status: "invited" }).lean();
  const withEmail = pending.filter((g) => g.email);
  runInBackground("relance des invités", async () => {
    for (const guest of withEmail) {
      try {
        await sendInvitationEmail(event, guest);
        await Invitation.updateOne({ _id: guest._id }, { $set: { lastSentAt: new Date() } });
      } catch (err) {
        logger.warn("Relance d'un invité :", err.message);
      }
    }
  });
  res.json({ emailed: withEmail.length, withoutEmail: pending.length - withEmail.length });
};

// --- Demande d'invitation (visiteur) ------------------------------------------------

/**
 * POST /events/:id/requests — « Demander une invitation » (événement privé sur validation
 * ou liste d'invités). Body : { name, phone, email, message, k }
 * Le visiteur doit avoir le lien de l'événement (k).
 */
const requestInvitation = async (req, res) => {
  assertId(req.params.id);
  const event = await Event.findById(req.params.id).lean();
  if (!event || event.visibility !== "private" || !["approval", "guestlist"].includes(event.privateAccess)) {
    throw notFound("Événement introuvable.");
  }
  if (!access.hasSecretLink(event, req.body?.k)) throw notFound("Événement introuvable.");
  access.assertNotFinished(event);

  const name = String(req.body?.name || req.user?.nom || "").trim().slice(0, 120);
  const phone = normalizePhone(req.body?.phone || req.user?.phone);
  const email = normalizeEmail(req.body?.email || req.user?.email);
  if (!name) throw badRequest("Indiquez votre nom.");
  if (!phone && !email) throw badRequest("Indiquez un numéro de téléphone ou un e-mail valide.");

  const or = [phone && { phone }, email && { email }, req.user && { user: req.user.id }].filter(Boolean);
  const existing = await Invitation.findOne({ event: event._id, $or: or }).lean();
  if (existing) {
    const messages = {
      requested: "Votre demande est déjà envoyée. L'organisateur va y répondre.",
      invited: "Vous êtes déjà invité(e) : utilisez le lien reçu par WhatsApp ou e-mail.",
      confirmed: "Vous avez déjà confirmé votre présence.",
      declined: "Vous aviez décliné cette invitation : utilisez votre lien d'invitation pour changer d'avis.",
      refused: "L'organisateur n'a pas pu accepter votre demande.",
    };
    return res.status(200).json({ status: existing.status, message: messages[existing.status] });
  }

  const invitation = await new Invitation({
    event: event._id,
    name,
    phone: phone || undefined,
    email: email || undefined,
    user: req.user?.id,
    status: "requested",
    source: "request",
    requestMessage: String(req.body?.message || "").slice(0, 500) || undefined,
  }).save();

  runInBackground("nouvelle demande d'invitation", () =>
    notifyUser(req.app.get("io"), {
      recipient: event.organizer,
      sender: req.user?.id,
      message: `${name} demande une invitation pour « ${event.name} ».`,
      link: `/dashboard/events/${event._id}/invites`,
    })
  );

  res.status(201).json({ status: invitation.status, message: "Demande envoyée. Vous serez prévenu(e) dès que l'organisateur aura répondu." });
};

// --- Invité (lien personnel /i/:token, sans compte) ----------------------------------

const loadByToken = async (token) => {
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(String(token || ""))) throw notFound("Invitation introuvable.");
  const invitation = await Invitation.findOne({ token });
  if (!invitation) throw notFound("Invitation introuvable.");
  const event = await Event.findById(invitation.event).populate("organizer", "nom").populate("category", "name icon emoji").lean();
  if (!event) throw notFound("Cet événement n'existe plus.");
  return { invitation, event };
};

/** Ce que l'invité voit sur sa page d'invitation. */
const publicView = async (invitation, event) => {
  const window = joinWindow(event);
  return {
    invitation: {
      name: invitation.name,
      status: invitation.status,
      plusOnes: invitation.plusOnes || 0,
      companions:
        invitation.status === "confirmed"
          ? (invitation.companions || []).map((c) => ({
              name: c.name || null,
              qrCodeImage: c.qrCodeImage || null,
              qrCodeToken: c.qrCodeToken || null,
              checkedIn: Boolean(c.checkedInAt),
            }))
          : [],
      respondedAt: invitation.respondedAt,
      checkedIn: Boolean(invitation.checkedInAt),
      qrCodeImage: invitation.status === "confirmed" ? invitation.qrCodeImage || null : null,
      qrCodeToken: invitation.status === "confirmed" ? invitation.qrCodeToken || null : null,
    },
    event: {
      id: String(event._id),
      name: event.name,
      description: event.description,
      imageUrl: event.imageUrl,
      startDate: event.startDate,
      endDate: event.endDate,
      time: event.time,
      endTime: event.endTime,
      city: event.city,
      neighborhood: event.neighborhood,
      country: event.country,
      format: event.format,
      price: event.price,
      category: event.category,
      organizer: event.organizer ? { nom: event.organizer.nom } : null,
      ticketImageUrl: event.ticketImageUrl,
      ticketColor: event.ticketColor,
      ticketNote: event.ticketNote,
      onlinePlatform: isOnline(event) ? detectPlatform(event.onlineLink) : null,
      hasOnlineLink: Boolean(event.onlineLink),
      onlineInstructions: invitation.status === "confirmed" ? event.onlineInstructions : undefined,
      replayAvailable: Boolean(event.replayUrl),
      startsAt: eventStart(event),
      endsAt: eventEnd(event),
      joinOpensAt: isOnline(event) && window ? window.opensAt : null,
      placesLeft: await access.placesLeft(event),
    },
  };
};

/** GET /invitations/:token */
const viewInvitation = async (req, res) => {
  const { invitation, event } = await loadByToken(req.params.token);
  if (req.user && !invitation.user && invitation.status === "confirmed") {
    invitation.user = req.user.id; // l'invité connecté retrouve son billet dans « Billets »
    await invitation.save();
  }
  res.json(await publicView(invitation, event));
};

/**
 * POST /invitations/:token/respond — Body : { response: "yes" | "no", companions?: number, companionNames?: string[] }
 * « Oui » : billet émis aussitôt (QR s'il y a un lieu), sans compte, + un billet par accompagnant.
 * Un invité déjà confirmé peut renvoyer « oui » pour changer son nombre d'accompagnants.
 */
const respondInvitation = async (req, res) => {
  const { invitation, event } = await loadByToken(req.params.token);
  const response = req.body?.response;
  if (!["yes", "no"].includes(response)) throw badRequest("Réponse invalide.");
  if (invitation.status === "requested") throw badRequest("Votre demande n'a pas encore été acceptée.");
  if (invitation.status === "refused") throw forbidden("Cette invitation n'est pas valable.");
  access.assertNotFinished(event);

  if (response === "yes") {
    const wanted = Math.min(toPlusOnes(req.body?.companions), invitation.plusOnes || 0);
    const names = Array.isArray(req.body?.companionNames) ? req.body.companionNames.map((n) => String(n || "").trim().slice(0, 120)) : [];
    const already = invitation.status === "confirmed" ? 1 + (invitation.companions || []).length : 0;
    const needed = 1 + wanted - already;
    if (needed > 0) await access.assertPlacesLeft(event, needed);

    // Accompagnants : on garde les billets déjà émis, on ajoute ou retire les autres
    const kept = (invitation.companions || []).slice(0, wanted);
    kept.forEach((c, i) => {
      if (names[i]) c.name = names[i];
    });
    for (let i = kept.length; i < wanted; i += 1) {
      kept.push(hasVenue(event) ? await companionTicket(event, invitation, names[i]) : { name: names[i] || undefined });
    }
    invitation.companions = kept;
  }

  if (response === "yes" && invitation.status !== "confirmed") {
    if (hasVenue(event) && !invitation.qrCodeToken) {
      const { qrCodeImage, token } = await qrCodeService.generateQRCodeForInscription(
        { nom: invitation.name, email: invitation.email },
        event,
        { _id: invitation._id }
      );
      invitation.qrCodeToken = token;
      invitation.qrCodeImage = qrCodeImage;
    }
    invitation.status = "confirmed";
    invitation.respondedAt = new Date();
    if (req.user && !invitation.user) invitation.user = req.user.id;
    await invitation.save();

    runInBackground("confirmation d'invitation", async () => {
      await notifyUser(req.app.get("io"), {
        recipient: event.organizer._id || event.organizer,
        sender: invitation.user,
        message: `${invitation.name} a confirmé sa présence à « ${event.name} ».`,
        link: `/dashboard/events/${event._id}/invites`,
      });
      if (invitation.email) {
        const mail = buildSimpleEmail({
          title: `Présence confirmée : ${event.name}`,
          lines: [
            `Bonjour ${invitation.name},`,
            hasVenue(event)
              ? "Votre présence est confirmée. Votre billet QR est sur votre page d'invitation : présentez-le à l'entrée."
              : "Votre présence est confirmée. Le bouton « Rejoindre » apparaîtra sur votre page d'invitation 15 minutes avant le début.",
          ],
          buttonText: hasVenue(event) ? "Afficher mon billet" : "Ouvrir ma page",
          buttonUrl: invitationUrl(invitation.token),
        });
        await sendEmail(invitation.email, `Présence confirmée : ${event.name}`, mail.text, mail.html);
      }
    });
  } else if (response === "no") {
    invitation.status = "declined";
    invitation.respondedAt = new Date();
    invitation.qrCodeImage = undefined;
    invitation.qrCodeToken = undefined;
    invitation.companions = [];
    await invitation.save();
  } else if (response === "yes") {
    await invitation.save(); // déjà confirmé : changement du nombre d'accompagnants
  }
  res.json(await publicView(invitation, event));
};

/** GET /invitations/:token/join — bouton « Rejoindre » pour un invité sans compte. */
const joinFromInvitation = async (req, res) => {
  const { invitation, event } = await loadByToken(req.params.token);
  if (invitation.status !== "confirmed") throw forbidden("Confirmez d'abord votre présence.");
  const result = access.resolveJoinUrl(event);
  if (result.kind === "live") await access.recordJoin(Invitation, { _id: invitation._id });
  res.json(result);
};

module.exports = {
  listInvitations,
  addInvitations,
  updateInvitation,
  getInvitation,
  deleteInvitation,
  remindInvitations,
  requestInvitation,
  viewInvitation,
  respondInvitation,
  joinFromInvitation,
  // tests
  summarize,
  invitationLines,
};
