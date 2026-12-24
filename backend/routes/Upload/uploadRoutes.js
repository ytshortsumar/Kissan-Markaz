import express from "express";
import {
  uploadMiddleware,
  uploadSingleFile,
  uploadMultipleFiles,
} from "../../controllers/Upload/uploadController.js";
import { protect } from "../../middleware/authMiddleware.js";
import { createRateLimiter } from "../../middleware/rateLimitMiddleware.js";

const router = express.Router();
const uploadLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 25,
  keyByUser: true,
  namespace: "upload_submit",
  message: "Upload limit reached. Please wait a few minutes.",
});

router.post("/", protect, uploadLimiter, uploadMiddleware.single("file"), uploadSingleFile);
router.post(
  "/multiple",
  protect,
  uploadLimiter,
  uploadMiddleware.array("files", 6),
  uploadMultipleFiles,
);

export default router;
