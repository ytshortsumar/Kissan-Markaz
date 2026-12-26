import express from "express";
import {
  addPayment,
  verifyPayment,
  getMyPayments,
} from "../../controllers/Payment/add_Payment.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";
import { createRateLimiter } from "../../middleware/rateLimitMiddleware.js";

const router = express.Router();

const paymentLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 15,
  keyByUser: true,
  namespace: "payment_actions",
  message: "Too many payment submissions. Please wait a few minutes.",
});

router.post("/add_payment", protect, authorizeRoles("farmer"), paymentLimiter, addPayment);
router.patch(
  "/:id/verify",
  protect,
  authorizeRoles("owner", "operator", "admin"),
  paymentLimiter,
  verifyPayment,
);
router.get("/mine", protect, getMyPayments);

export default router;
