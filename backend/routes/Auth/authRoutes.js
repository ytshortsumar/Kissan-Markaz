import express from "express";
import { signupUser } from "../../controllers/User/add_User.js";
import {
  LoginUser,
  reportAdminLoginFailure,
} from "../../controllers/User/login_User.js";
import { getMe, updateMe } from "../../controllers/User/profile_User.js";
import {
  firebaseSync,
  toggleFavorite,
} from "../../controllers/User/firebase_User.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";
import { createRateLimiter } from "../../middleware/rateLimitMiddleware.js";
import User from "../../models/User.js";
import { sendSecurityAlertDirect } from "../../utils/securityAlertHelper.js";

const router = express.Router();

// Normal user rate limits stay silent (no email to user or admin).
// If a rate-limited /login attempt targets an Admin email, always send an Admin alert.
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 12,
  namespace: "auth_attempts",
  alertOnLimit: false,
  message: "Too many authentication attempts. Please try again later.",
  async onLimit(req, retryAfterSec) {
    const targetEmail = req.body?.email?.trim()?.toLowerCase();
    if (!targetEmail) return;
    const adm = await User.findOne({ email: targetEmail, role: "admin" })
      .select("_id email")
      .lean()
      .catch(() => null);
    if (adm) {
      await sendSecurityAlertDirect({
        req,
        userId: adm._id,
        actorEmail: adm.email,
        actorRole: "admin",
        outcome: "FAILED",
        action: "ADMIN_LOGIN_FAILED",
        title: "Admin login failed",
        severity: "critical",
        skipCooldown: true,
        details: `Admin login attempt blocked by auth rate limiter (429, retry in ${retryAfterSec}s)`,
      });
    }
  },
});

router.post("/signup", authLimiter, signupUser);
router.post("/login", authLimiter, LoginUser);
router.post("/login-failure-report", reportAdminLoginFailure);
router.post("/firebase-sync", authLimiter, firebaseSync);
router.get("/me", protect, getMe);
router.patch("/me", protect, updateMe);
router.patch("/favorites/:equipmentId", protect, authorizeRoles("farmer"), toggleFavorite);

export default router;
