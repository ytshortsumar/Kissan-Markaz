import express from "express";
import { addReview } from "../../controllers/Review/add_Review.js";
import { getReview } from "../../controllers/Review/get_Review.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";
import { createRateLimiter } from "../../middleware/rateLimitMiddleware.js";

const router = express.Router();

const reviewLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 12,
  keyByUser: true,
  namespace: "review_submit",
  message: "Too many review requests. Please wait a few minutes.",
});

router.post("/add_review", protect, authorizeRoles("farmer"), reviewLimiter, addReview);
router.get("/get_reviews", getReview);
router.get("/equipment/:equipmentId", getReview);

export default router;
