import express from "express";
import { addEquipment } from "../../controllers/Equipment/add_Equipment.js";
import {
  getEquipment,
  getMyEquipment,
  getEquipmentById,
} from "../../controllers/Equipment/get_Equipment.js";
import {
  updateEquipment,
  deleteEquipment,
} from "../../controllers/Equipment/update_Equipment.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";
import { createRateLimiter } from "../../middleware/rateLimitMiddleware.js";

const router = express.Router();

const equipmentWriteLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 20,
  keyByUser: true,
  namespace: "equipment_write",
  message: "Too many equipment changes. Please wait a few minutes.",
});

router.get("/", getEquipment);
router.get("/mine", protect, authorizeRoles("owner", "admin"), getMyEquipment);
router.get("/:id", getEquipmentById);

router.post(
  "/add_equipment",
  protect,
  authorizeRoles("owner", "admin"),
  equipmentWriteLimiter,
  addEquipment,
);
router.post("/", protect, authorizeRoles("owner", "admin"), equipmentWriteLimiter, addEquipment);
router.patch(
  "/:id",
  protect,
  authorizeRoles("owner", "admin"),
  equipmentWriteLimiter,
  updateEquipment,
);
router.delete(
  "/:id",
  protect,
  authorizeRoles("owner", "admin"),
  equipmentWriteLimiter,
  deleteEquipment,
);

export default router;
