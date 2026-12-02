const Notification = require("../models/Notification");
const { emitToUser } = require("../socket/socketHandler");
const logger = require("../utils/logger");

/**
 * Enregistre une notification et la pousse en temps réel (Socket.IO).
 */
const notifyUser = async (io, { recipient, sender, message, link }) => {
  const saved = await new Notification({ user: recipient, sender, message, link }).save();
  emitToUser(io, recipient.toString(), "new_notification", saved);
  return saved;
};

/**
 * Notifie une liste de destinataires, en excluant l'auteur de l'action.
 * @param {Array<{_id: any}>} recipients
 */
const notifyParticipants = async (io, recipients, { sender, message, link }) => {
  const targets = (recipients || []).filter((p) => p._id.toString() !== sender.toString());
  for (const participant of targets) {
    await notifyUser(io, { recipient: participant._id, sender, message, link });
  }
};

/**
 * Exécute une tâche secondaire sans bloquer la réponse HTTP (« fire-and-forget »).
 * Les erreurs sont journalisées, jamais propagées.
 */
const runInBackground = (label, task) => {
  Promise.resolve()
    .then(task)
    .catch((error) => logger.error(`Erreur tâche de fond (${label}) :`, error));
};

module.exports = { notifyUser, notifyParticipants, runInBackground };
