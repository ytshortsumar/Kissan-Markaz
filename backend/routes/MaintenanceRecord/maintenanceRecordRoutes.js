import express from "express";
import {
  addMaintenanceRecord,
  getMaintenanceByEquipment,
} from "../../controllers/MaintenanceRecord/add_MaintenanceRecord.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";

const router = express.Router();

router.get("/equipment/:equipmentId", getMaintenanceByEquipment);
router.post(
  "/add_maintenance_record",
  protect,
  authorizeRoles("owner", "admin"),
  addMaintenanceRecord,
);

export default router;
