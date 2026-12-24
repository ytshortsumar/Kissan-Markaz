import express from "express";
import {
  addDispute,
  getMyDisputes,
} from "../../controllers/Dispute/add_Dispute.js";
import { protect } from "../../middleware/authMiddleware.js";

const router = express.Router();

router.get("/mine", protect, getMyDisputes);
router.post("/add_dispute", protect, addDispute);

export default router;
