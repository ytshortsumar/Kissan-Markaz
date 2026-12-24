import express from "express";
import { addAuditLog } from "../../controllers/AuditLog/add_AuditLog.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";

const router = express.Router();

router.post(
  "/add_audit_log",
  protect,
  authorizeRoles("admin"),
  addAuditLog,
);

export default router;
