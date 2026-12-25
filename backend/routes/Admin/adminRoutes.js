import express from "express";
import {
  getAdminDashboard,
  getAdminUsers,
  reviewAdminUserKyc,
  updateAdminUserStatus,
  deleteAdminUser,
  getAdminEquipment,
  verifyAdminEquipment,
  updateAdminEquipmentStatus,
  deleteAdminEquipment,
  getAdminOperators,
  verifyAdminOperator,
  verifyAdminOperatorService,
  deleteAdminOperator,
  getAdminBookings,
  getAdminDisputes,
  resolveAdminDispute,
  getAdminAuditLogs,
  getAdminEmailStatus,
  sendAdminTestEmail,
  getAdminMaintenance,
  updateAdminMaintenance,
} from "../../controllers/Admin/adminController.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect, authorizeRoles("admin"));

router.get("/dashboard", getAdminDashboard);

router.get("/users", getAdminUsers);
router.patch("/users/:id/kyc", reviewAdminUserKyc);
router.patch("/users/:id/status", updateAdminUserStatus);
router.delete("/users/:id", deleteAdminUser);

router.get("/equipment", getAdminEquipment);
router.patch("/equipment/:id/verification", verifyAdminEquipment);
router.patch("/equipment/:id/status", updateAdminEquipmentStatus);
router.delete("/equipment/:id", deleteAdminEquipment);

router.get("/operators", getAdminOperators);
router.patch("/operators/:id/verification", verifyAdminOperator);
router.patch("/operators/:id/services/:serviceId/verification", verifyAdminOperatorService);
router.delete("/operators/:id", deleteAdminOperator);

router.get("/bookings", getAdminBookings);
router.get("/disputes", getAdminDisputes);
router.patch("/disputes/:id/resolve", resolveAdminDispute);
router.get("/audit-logs", getAdminAuditLogs);
router.get("/email-status", getAdminEmailStatus);
router.post("/email-test", sendAdminTestEmail);
router.get("/maintenance", getAdminMaintenance);
router.patch("/maintenance", updateAdminMaintenance);

export default router;
