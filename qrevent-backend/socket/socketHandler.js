const jwt = require("jsonwebtoken");
const config = require("../utils/config");

// Chaque utilisateur rejoint son propre « salon » Socket.IO : toutes ses connexions
// (téléphone + ordinateur, plusieurs onglets) reçoivent ses notifications.
// Avant, une seule connexion par utilisateur était gardée : ouvrir un 2e onglet
// puis le fermer coupait les notifications en temps réel du premier.
const roomOf = (userId) => `user:${userId}`;

/**
 * Émettre un événement à un utilisateur connecté
 * @param {Server} io - Instance Socket.IO
 * @param {string} userId - ID de l'utilisateur
 * @param {string} event - Nom de l'événement
 * @param {any} data - Données à envoyer
 */
const emitToUser = (io, userId, event, data) => {
  if (!userId) return;

  if (!io) return;
  // Sans connexion ouverte, rien n'est perdu : la notification est en base et s'affiche au prochain chargement.
  io.to(roomOf(userId.toString())).emit(event, data);
};

/**
 * Handler principal pour Socket.IO avec authentification JWT
 * @param {Server} io - Instance Socket.IO
 */
const socketHandler = (io) => {
  // Middleware d'authentification
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Authentification échouée : Token manquant"));

    try {
      const decoded = jwt.verify(token, config.JWT_SECRET);
      if (!decoded.id) return next(new Error("Authentification échouée : Token invalide"));

      socket.user = decoded; // { id, role, ... }
      next();
    } catch (err) {
      return next(new Error("Authentification échouée : Token invalide"));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.user.id.toString();
    console.log(`[Socket] ✅ Utilisateur connecté: ${userId} (Socket ID: ${socket.id})`);

    socket.join(roomOf(userId));

    socket.on("disconnect", () => {
      console.log(`[Socket] ❌ Utilisateur déconnecté: ${userId}`);
    });
  });
};


module.exports = {
  socketHandler,
  emitToUser,
};
