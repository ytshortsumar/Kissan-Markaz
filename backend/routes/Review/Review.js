import express from "express";
import { addReview } from "../../controllers/Review/add_Review.js";
import { getReview } from "../../controllers/Review/get_Review.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";

const router = express.Router();

router.post("/add_review", protect, authorizeRoles("farmer"), addReview);
router.get("/get_reviews", getReview);
router.get("/equipment/:equipmentId", getReview);

export default router;
