import express from "express";
import {
  addDispute,
  getMyDisputes,
} from "../../controllers/Dispute/add_Dispute.js";
import { protect } from "../../middleware/authMiddleware.js";
import { createRateLimiter } from "../../middleware/rateLimitMiddleware.js";

const router = express.Router();

const disputeLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyByUser: true,
  namespace: "dispute_submit",
  message: "Too many dispute submissions. Please wait a while.",
});

router.get("/mine", protect, getMyDisputes);
router.post("/add_dispute", protect, disputeLimiter, addDispute);

export default router;
