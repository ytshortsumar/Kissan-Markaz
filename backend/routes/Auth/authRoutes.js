import express from "express";
import { signupUser } from "../../controllers/User/add_User.js";
import { LoginUser } from "../../controllers/User/login_User.js";
import { getMe, updateMe } from "../../controllers/User/profile_User.js";
import {
  firebaseSync,
  toggleFavorite,
} from "../../controllers/User/firebase_User.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";
import { createRateLimiter } from "../../middleware/rateLimitMiddleware.js";

const router = express.Router();
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 12,
  namespace: "auth_attempts",
  severity: "critical",
  message: "Too many authentication attempts. Please try again later.",
});

router.post("/signup", authLimiter, signupUser);
router.post("/login", authLimiter, LoginUser);
router.post("/firebase-sync", authLimiter, firebaseSync);
router.get("/me", protect, getMe);
router.patch("/me", protect, updateMe);
router.patch("/favorites/:equipmentId", protect, authorizeRoles("farmer"), toggleFavorite);

export default router;
