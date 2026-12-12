const Notification = require("../models/Notification");
const { translate } = require("../utils/i18n");
const MSG_AUTH_REQUIRED = "Authentification requise";


// --- Récupérer les notifications de l'utilisateur connecté ---
const getMyNotifications = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: MSG_AUTH_REQUIRED });
    }

    const notifications = await Notification.find({ user: userId })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(); // Plus performant, pas d'objets Mongoose

    // Même forme que les autres réponses (champ « id ») : le frontend s'appuie dessus.
    // Texte enregistré en français : affiché dans la langue de l'application
    return res.json(
      notifications.map(({ _id, __v, ...n }) => ({ ...n, message: translate(n.message, req.lang), id: String(_id), _id: String(_id) }))
    );
  } catch (error) {
    next(error);
  }
};

// --- Marquer toutes les notifications comme lues ---
const markAllAsRead = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: MSG_AUTH_REQUIRED });
    }

    await Notification.updateMany(
      { user: userId, isRead: false },
      { isRead: true }
    );

    return res.status(200).json({ message: "Toutes les notifications ont été marquées comme lues." });
  } catch (error) {
    next(error);
  }
};

// --- Supprimer une notification ---
const deleteNotification = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({ error: MSG_AUTH_REQUIRED });
    }

    const notification = await Notification.findOneAndDelete({
      _id: id,
      user: userId,
    });

    if (!notification) {
      return res.status(404).json({ error: "Notification non trouvée" });
    }

    return res.status(200).json({ message: "Notification supprimée" });
  } catch (error) {
    next(error);
  }
};

// --- Marquer une seule notification comme lue ---
const markOneAsRead = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({ error: MSG_AUTH_REQUIRED });
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: id, user: userId },
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ error: "Notification non trouvée" });
    }

    const json = notification.toJSON();
    return res.status(200).json({ ...json, _id: json.id });
  } catch (error) {
    next(error);
  }
};

// --- Supprimer toutes les notifications ---
const deleteAllNotifications = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: MSG_AUTH_REQUIRED });
    }

    await Notification.deleteMany({ user: userId });

    return res.status(200).json({ message: "Toutes les notifications ont été supprimées" });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMyNotifications,
  markAllAsRead,
  markOneAsRead,
  deleteNotification,
  deleteAllNotifications,
};
