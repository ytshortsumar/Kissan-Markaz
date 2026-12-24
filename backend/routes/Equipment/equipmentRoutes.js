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

const router = express.Router();

router.get("/", getEquipment);
router.get("/mine", protect, authorizeRoles("owner", "admin"), getMyEquipment);
router.get("/:id", getEquipmentById);

router.post(
  "/add_equipment",
  protect,
  authorizeRoles("owner", "admin"),
  addEquipment,
);
router.post("/", protect, authorizeRoles("owner", "admin"), addEquipment);
router.patch(
  "/:id",
  protect,
  authorizeRoles("owner", "admin"),
  updateEquipment,
);
router.delete(
  "/:id",
  protect,
  authorizeRoles("owner", "admin"),
  deleteEquipment,
);

export default router;
