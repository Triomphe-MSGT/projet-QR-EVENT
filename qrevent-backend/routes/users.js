const express = require("express");
const router = express.Router();
const { getMyPreferences, updateMyPreferences } = require("../controllers/preferencesController");

const {
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  getAllUsers,
  getMe,
  updateMe,
  uploadUserAvatar,
  getMyEvents,
  changeMyPassword,
  deleteMe,
} = require("../controllers/userController");

const { userExtractor, authorize, requireAuth } = require("../utils/middleware");
const createUpload = require("../utils/multerConfig");
const upload = createUpload("users");

// --- Route publique pour les visiteurs ---
router.get(
  "/me",
  (req, res, next) => {
    const authHeader = req.headers.authorization;

    // 🚫 Si pas de token → on renvoie une réponse "visiteur"
    if (!authHeader) {
      return res.json({
        message: "aucun utililisateur n'est connecté",
        user: null,
        role: "visiteur",
      });
    }

    next();
  },
  userExtractor,
  getMe
);

// --- Routes protégées pour les utilisateurs connectés ---

// PUT /api/users/me
router.put("/me", userExtractor, requireAuth, updateMe);

// GET / PUT /api/users/me/preferences (centres d'intérêt, au moins 3)
router.get("/me/preferences", userExtractor, requireAuth, getMyPreferences);
router.put("/me/preferences", userExtractor, requireAuth, updateMyPreferences);

// GET /api/users/me/events
router.get("/me/events", userExtractor, getMyEvents);

// POST /api/users/avatar
router.post(
  "/avatar",
  userExtractor,
  requireAuth,
  upload.single("avatar"),
  uploadUserAvatar
);

// --- Routes réservées aux administrateurs ---
// (gestion des comptes : un organisateur ne doit ni lister, ni créer, ni modifier les comptes des autres)

// GET /api/users/
router.get(
  "/",
  userExtractor,
  authorize(["Administrateur"]),
  getAllUsers
);

// GET /api/users/:id
router.get(
  "/:id",
  userExtractor,
  authorize(["Administrateur"]),
  getUserById
);

// POST /api/users/
router.post(
  "/",
  userExtractor,
  authorize(["Administrateur"]),
  upload.single("image"),
  createUser
);
// Ancien passage direct (anciennes versions de l'appli) : remplacé par le formulaire /api/trust/me
router.post("/me/upgrade-organizer", userExtractor, (req, res) =>
  res.status(410).json({ error: "Mettez à jour l'application pour devenir organisateur." })
);
// PUT /api/users/:id
router.put(
  "/:id",
  userExtractor,
  authorize(["Administrateur"]),
  upload.single("image"),
  updateUser
);

router.post("/me/change-password", userExtractor, requireAuth, changeMyPassword);

// DELETE /api/users/me
router.delete("/me", userExtractor, requireAuth, deleteMe);
// DELETE /api/users/:id
router.delete("/:id", userExtractor, authorize(["administrateur"]), deleteUser);

module.exports = router;
