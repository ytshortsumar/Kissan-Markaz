import express from "express";
import {
  addPayment,
  verifyPayment,
  getMyPayments,
} from "../../controllers/Payment/add_Payment.js";
import { protect } from "../../middleware/authMiddleware.js";

const router = express.Router();

router.post("/add_payment", protect, addPayment);
router.patch("/:id/verify", protect, verifyPayment);
router.get("/mine", protect, getMyPayments);

export default router;
