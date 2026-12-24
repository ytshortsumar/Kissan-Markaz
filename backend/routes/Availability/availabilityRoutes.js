import express from "express";
import {
  addAvailability,
  getAvailability,
  deleteAvailability,
} from "../../controllers/Availability/add_Availability.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";

const router = express.Router();

router.get("/:equipmentId", getAvailability);
router.post(
  "/add_availability",
  protect,
  authorizeRoles("owner", "admin"),
  addAvailability,
);
router.delete(
  "/:id",
  protect,
  authorizeRoles("owner", "admin"),
  deleteAvailability,
);

export default router;
