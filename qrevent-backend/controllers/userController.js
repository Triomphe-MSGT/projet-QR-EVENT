const User = require("../models/user");
const { PASSWORD_POLICY_MESSAGE, isValidPassword } = require("../utils/password");
const HIDDEN_FIELDS = "-passwordHash";
const MSG_USER_NOT_FOUND = "Utilisateur non trouvé";
const MSG_USER_NOT_FOUND_DOT = "Utilisateur non trouvé.";
const bcrypt = require("bcrypt");
const Event = require("../models/event");
const Inscription = require("../models/inscription");
const Invitation = require("../models/invitation");
const { detectPlatform } = require("../utils/contact");
const { eventStart, eventEnd } = require("../utils/eventTime");
const { deleteOrganizerContent } = require("../services/eventCleanupService");

/**
 * Données liées à un compte supprimé : ses inscriptions, sa présence dans les listes
 * (inscrits, J'aime, favoris) et, s'il organise, tous ses événements et son historique.
 */
const removeUserData = async (userId) => {
  await deleteOrganizerContent(userId);
  await Inscription.deleteMany({ participant: userId });
  await Event.updateMany(
    { $or: [{ participants: userId }, { likes: userId }, { savedBy: userId }] },
    { $pull: { participants: userId, likes: userId, savedBy: userId } }
  );
};

// -----------------------------------------------------
// GET : tous les utilisateurs (admin uniquement)
// -----------------------------------------------------
const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find().select(HIDDEN_FIELDS).lean();
    res.json(users);
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// GET : utilisateur par ID
// -----------------------------------------------------
const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id)
      .select(HIDDEN_FIELDS)
      .lean();

    if (!user) {
      return res.status(404).json({ error: MSG_USER_NOT_FOUND });
    }

    res.json(user);
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// POST : création de compte utilisateur
// -----------------------------------------------------
const createUser = async (req, res, next) => {
  try {
    const { nom, email, password, role, sexe, profession, phone } = req.body;

    const exists = await User.findOne({ email });
    if (exists) {
      return res.status(400).json({ error: "Cet email est déjà utilisé." });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const newUser = new User({
      nom,
      email,
      passwordHash,
      role,
      sexe,
      profession,
      phone,
      image: req.file ? req.file.path : null,
    });

    const savedUser = await newUser.save();
    res.status(201).json(savedUser);
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// PUT : mise à jour d’un utilisateur (Admin ou lui-même)
// -----------------------------------------------------
const updateUser = async (req, res, next) => {
  try {
    const targetUser = await User.findById(req.params.id);
    if (!targetUser)
      return res.status(404).json({ error: MSG_USER_NOT_FOUND });

    // ➤ Participant : peut seulement modifier son propre profil
    if (req.user.role === "Participant" && req.user.id !== targetUser.id) {
      return res.status(403).json({ error: "Accès refusé." });
    }

    const updateData = {
      nom: req.body.nom,
      email: req.body.email,
      role: req.body.role,
      sexe: req.body.sexe,
      profession: req.body.profession,
      phone: req.body.phone,
      image: req.file ? req.file.path : targetUser.image,
    };

    const updatedUser = await User.findByIdAndUpdate(
      targetUser.id,
      updateData,
      { new: true, runValidators: true }
    ).select(HIDDEN_FIELDS);

    res.json(updatedUser);
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// DELETE : suppression d’un utilisateur (Admin uniquement)
// -----------------------------------------------------
const deleteUser = async (req, res, next) => {
  try {
    if (req.user.role.toLowerCase() !== "administrateur") {
      return res.status(403).json({
        error: "Seul l'administrateur peut supprimer un utilisateur.",
      });
    }

    const target = await User.findById(req.params.id).select("_id").lean();
    if (!target) return res.status(404).json({ error: MSG_USER_NOT_FOUND });

    await removeUserData(target._id);
    await User.deleteOne({ _id: target._id });

    res.status(204).end();
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// GET : profil connecté
// -----------------------------------------------------
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id)
      .select(HIDDEN_FIELDS)
      .lean();

    if (!user) return res.status(404).json({ error: MSG_USER_NOT_FOUND });

    res.json(user);
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// PUT : mise à jour du profil connecté
// -----------------------------------------------------
// Champs qu'un utilisateur peut modifier lui-même. Le rôle, l'e-mail, le mot de passe
// et l'état de vérification ne passent jamais par cette route.
const SELF_EDITABLE_FIELDS = ["nom", "sexe", "profession", "phone"];

const updateMe = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { email } = req.body;
    if (email && String(email).trim().toLowerCase() !== String(req.user.email || "").trim().toLowerCase()) {
      return res.status(400).json({ error: "L'adresse e-mail ne peut pas être modifiée ici. Contactez le support." });
    }

    const changes = Object.fromEntries(
      SELF_EDITABLE_FIELDS.filter((field) => req.body[field] !== undefined).map((field) => [field, req.body[field]])
    );
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      changes,
      { new: true, runValidators: true }
    ).select(HIDDEN_FIELDS);

    res.json(updatedUser);
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// POST : upload avatar utilisateur
// -----------------------------------------------------
const uploadUserAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Aucun fichier fourni" });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: MSG_USER_NOT_FOUND });

    // Mise à jour avatar
    user.image = req.file.path;
    await user.save();

    res.json({ image: user.image });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// GET : événements organisés + événements participés
// -----------------------------------------------------
const getMyEvents = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: "Authentification requise." });
    }

    const userId = req.user.id;

    const organizedEvents = await Event.find({ organizer: userId })
      .populate("category", "name emoji")
      .populate("participants", "nom email role sexe profession")
      .sort({ startDate: -1 })
      .lean();

    const inscriptions = await Inscription.find({ participant: userId })
      .select("event qrCodeImage")
      .populate({
        path: "event",
        populate: { path: "category", select: "name emoji" },
      })
      .lean();

    // Champs utiles au billet : dates, format (bouton « Rejoindre » en ligne), lieu
    const ticketFields = (e) => ({
      id: e._id,
      name: e.name,
      startDate: e.startDate,
      endDate: e.endDate,
      time: e.time,
      endTime: e.endTime,
      format: e.format,
      visibility: e.visibility,
      city: e.city,
      neighborhood: e.neighborhood,
      location: e.location,
      imageUrl: e.imageUrl,
      category: e.category,
      onlinePlatform: detectPlatform(e.onlineLink),
      hasOnlineLink: Boolean(e.onlineLink),
      hasReplay: Boolean(e.replayUrl),
      startsAt: eventStart(e),
      endsAt: eventEnd(e),
      ticketImageUrl: e.ticketImageUrl,
      ticketColor: e.ticketColor,
      ticketNote: e.ticketNote,
    });

    const participatedEvents = inscriptions
      .filter((i) => i.event)
      .map((i) => ({
        ...ticketFields(i.event),
        kind: "inscription",
        qrCodeImage: i.qrCodeImage,
      }));

    // Billets d'invitation (événements privés) rattachés au compte
    const invitations = await Invitation.find({ user: userId, status: "confirmed" })
      .select("event token qrCodeImage companions name")
      .populate({ path: "event", populate: { path: "category", select: "name emoji" } })
      .lean();
    const known = new Set(participatedEvents.map((e) => String(e.id)));
    invitations
      .filter((i) => i.event && !known.has(String(i.event._id)))
      .forEach((i) =>
        participatedEvents.push({
          ...ticketFields(i.event),
          kind: "invitation",
          invitationToken: i.token,
          holderName: i.name,
          companionsCount: (i.companions || []).length,
          qrCodeImage: i.qrCodeImage,
        })
      );

    // Les données des inscrits ne sont pas utiles ici et ne doivent pas circuler
    organizedEvents.forEach((e) => delete e.onlineLink);

    res.json({
      organized: organizedEvents,
      participated: participatedEvents,
    });
  } catch (error) {
    console.error("Error in getMyEvents:", error);
    next(error);
  }
};

// -----------------------------------------------------
// POST : passer de participant → organisateur
// -----------------------------------------------------
const upgradeToOrganizer = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) return res.status(404).json({ error: MSG_USER_NOT_FOUND_DOT });

    if (user.role !== "Participant") {
      return res.status(400).json({
        error: "Seul un Participant peut devenir Organisateur.",
      });
    }

    const { profession, sexe, phone } = req.body;
    if (!profession || !sexe || !phone) {
      return res.status(400).json({
        error: "La profession, le sexe et le numéro de téléphone sont requis.",
      });
    }

    user.role = "Organisateur";
    user.profession = profession;
    user.sexe = sexe;
    user.phone = phone;

    const updated = await user.save();

    res.json({
      message: "Félicitations, vous êtes maintenant Organisateur !",
      user: updated.toJSON(),
    });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// PUT : changer mot de passe
// -----------------------------------------------------
const changeMyPassword = async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body;

    if (!oldPassword || !newPassword)
      return res.status(400).json({
        error: "L'ancien et le nouveau mot de passe sont requis.",
      });

    if (!isValidPassword(newPassword)) {
      return res.status(400).json({ error: PASSWORD_POLICY_MESSAGE });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: MSG_USER_NOT_FOUND_DOT });

    const isMatch = await bcrypt.compare(oldPassword, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: "L'ancien mot de passe est incorrect." });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ message: "Mot de passe mis à jour avec succès." });
  } catch (error) {
    next(error);
  }
};

// -----------------------------------------------------
// DELETE : supprimer mon compte
// -----------------------------------------------------
const deleteMe = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const exists = await User.exists({ _id: userId });
    if (!exists) return res.status(404).json({ error: MSG_USER_NOT_FOUND_DOT });

    await removeUserData(userId);
    await User.deleteOne({ _id: userId });

    res.status(204).end();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  getMe,
  updateMe,
  uploadUserAvatar,
  getMyEvents,
  upgradeToOrganizer,
  changeMyPassword,
  deleteMe,
};
