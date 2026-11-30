import express from "express";
import { addReview } from "../../controllers/Review/add_Review.js";
import { getReview } from "../../controllers/Review/get_Review.js";

const router = express.Router();

router.post("/add_review", addReview);
router.get("/get_reviews", getReview);

export default router;
