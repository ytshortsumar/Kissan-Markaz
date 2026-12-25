import express from "express";
import {
  addPayment,
  verifyPayment,
  getMyPayments,
} from "../../controllers/Payment/add_Payment.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";

const router = express.Router();

router.post("/add_payment", protect, authorizeRoles("farmer"), addPayment);
router.patch("/:id/verify", protect, authorizeRoles("owner", "admin"), verifyPayment);
router.get("/mine", protect, getMyPayments);

export default router;
