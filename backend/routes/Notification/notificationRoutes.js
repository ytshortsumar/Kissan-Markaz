import express from "express";
import {
  addNotification,
  getMyNotifications,
  markNotificationRead,
} from "../../controllers/Notification/add_Notification.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";

const router = express.Router();

router.get("/mine", protect, getMyNotifications);
router.patch("/:id/read", protect, markNotificationRead);
router.post(
  "/add_notification",
  protect,
  authorizeRoles("admin"),
  addNotification,
);

export default router;
