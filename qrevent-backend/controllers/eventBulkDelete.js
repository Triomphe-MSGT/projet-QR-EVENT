/**
 * Suppression groupée : « tous mes événements » (organisateur) ou tous ceux de la plateforme (administrateur).
 * Mêmes règles que la suppression d'un seul événement (délai de 24 h, billets payés) :
 * ce qui ne peut pas être supprimé est conservé et compté dans la réponse.
 */
const Event = require("../models/event");
const Payment = require("../models/payment");
const { assertCanDelete } = require("./events");
const { purgeEvent } = require("../services/eventCleanupService");
const { notifyParticipants, runInBackground } = require("../services/notificationService");
const { badRequest, forbidden } = require("../utils/httpError");
const logger = require("../utils/logger");

const CONFIRM_WORD = "SUPPRIMER";
const CHECKOUT_MS = 30 * 60 * 1000; // guichet de paiement en ligne peut-être encore ouvert

const readScope = (user, value) => {
  const scope = value || "mine";
  if (!["mine", "all"].includes(scope)) throw badRequest("Portée invalide.");
  if (scope === "all" && user.role !== "Administrateur") throw forbidden();
  return scope;
};

/** Paiements qui interdisent la suppression : billet payé, ou paiement en ligne en cours. */
const blockingPayments = () => ({
  $or: [
    { status: "ACCEPTED" },
    { status: "PENDING", provider: { $ne: "whatsapp" }, createdAt: { $gte: new Date(Date.now() - CHECKOUT_MS) } },
  ],
});

const isWithinRules = (user, event) => {
  try {
    assertCanDelete(user, event);
    return true;
  } catch {
    return false;
  }
};

const sortEvents = async (user, scope) => {
  const events = await Event.find(scope === "all" ? {} : { organizer: user.id })
    .select("_id name organizer category participants imageUrl ticketImageUrl videoUrl createdAt")
    .lean();
  const paidIds = await Payment.distinct("event", { event: { $in: events.map((e) => e._id) }, ...blockingPayments() });
  const paid = new Set((paidIds || []).map(String));
  const result = { deletable: [], keptPaid: 0, keptExpired: 0 };
  for (const event of events) {
    if (paid.has(String(event._id))) result.keptPaid += 1;
    else if (!isWithinRules(user, event)) result.keptExpired += 1;
    else result.deletable.push(event);
  }
  return result;
};

/** GET /api/events/bulk-delete?scope=mine|all — ce qui serait supprimé, sans rien supprimer. */
const preview = async (req, res) => {
  const { deletable, keptPaid, keptExpired } = await sortEvents(req.user, readScope(req.user, req.query.scope));
  res.json({ deletable: deletable.length, keptPaid, keptExpired });
};

/** POST /api/events/bulk-delete — { scope, confirm: "SUPPRIMER" } */
const bulkDelete = async (req, res) => {
  const { user } = req;
  const scope = readScope(user, req.body?.scope);
  if (req.body?.confirm !== CONFIRM_WORD) throw badRequest(`Écrivez ${CONFIRM_WORD} pour confirmer.`);

  const sorted = await sortEvents(user, scope);
  let { keptPaid } = sorted;
  let deleted = 0;
  let failed = 0;
  const notices = [];
  for (const event of sorted.deletable) {
    try {
      // Revérifié juste avant : un paiement a pu arriver entre-temps
      if (await Payment.exists({ event: event._id, ...blockingPayments() })) {
        keptPaid += 1;
        continue;
      }
      await purgeEvent(event);
      deleted += 1;
      if (event.participants?.length) notices.push(event);
    } catch (err) {
      failed += 1;
      logger.error(`Suppression groupée de « ${event.name} » :`, err.message);
    }
  }
  logger.info(`Suppression groupée (${scope}) par ${user.id} : ${deleted} événement(s).`);

  runInBackground("notifications bulkDelete", async () => {
    for (const event of notices) {
      await notifyParticipants(req.app.get("io"), event.participants.map((id) => ({ _id: id })), {
        sender: user.id,
        message: `L'événement "${event.name}" a été annulé.`,
        link: "/dashboard",
      });
    }
  });

  res.json({ deleted, failed, keptPaid, keptExpired: sorted.keptExpired });
};

module.exports = { preview, bulkDelete };
