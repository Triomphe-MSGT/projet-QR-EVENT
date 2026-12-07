const express = require("express");
const router = express.Router();
const {
  register,
  verifyEmail,
  resendCode,
  login,
  googleLogin,
  forgotPassword,
  resetPassword,
} = require("../controllers/auth/authController");
const createUpload = require("../utils/multerConfig");
const { rateLimit } = require("../utils/rateLimit");

const upload = createUpload("users");
const MINUTE = 60 * 1000;

// Limites anti-abus (par adresse IP, et par e-mail pour les codes)
const limits = {
  register: rateLimit({ name: "register", windowMs: 60 * MINUTE, max: 10 }),
  login: rateLimit({ name: "login", windowMs: 15 * MINUTE, max: 20 }),
  verify: rateLimit({ name: "verify", windowMs: 15 * MINUTE, max: 10, perEmail: true }),
  resend: rateLimit({ name: "resend", windowMs: 15 * MINUTE, max: 5, perEmail: true }),
  password: rateLimit({ name: "password", windowMs: 15 * MINUTE, max: 5 }),
};

router.post("/register", limits.register, upload.single("image"), register);
router.post("/verify-email", limits.verify, verifyEmail);
router.post("/resend-code", limits.resend, resendCode);

router.post("/login", limits.login, login);
router.post("/google", limits.login, googleLogin);

router.post("/forgot-password", limits.password, forgotPassword);
router.post("/reset-password", limits.password, resetPassword);

module.exports = router;
