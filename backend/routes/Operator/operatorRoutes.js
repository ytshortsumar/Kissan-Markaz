import express from "express";
import {
  addOperator,
  addOperatorService,
  updateOperatorService,
  deleteOperatorService,
  getOperators,
  getMyOperatorProfile,
} from "../../controllers/Operator/add_Operator.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";

const router = express.Router();

router.get("/", getOperators);
router.get(
  "/me",
  protect,
  authorizeRoles("operator", "admin"),
  getMyOperatorProfile,
);
router.post(
  "/add_operator",
  protect,
  authorizeRoles("operator", "admin"),
  addOperator,
);
router.patch(
  "/me",
  protect,
  authorizeRoles("operator", "admin"),
  addOperator,
);
router.post(
  "/services",
  protect,
  authorizeRoles("operator", "admin"),
  addOperatorService,
);
router.patch(
  "/services/:serviceId",
  protect,
  authorizeRoles("operator", "admin"),
  updateOperatorService,
);
router.delete(
  "/services/:serviceId",
  protect,
  authorizeRoles("operator", "admin"),
  deleteOperatorService,
);

export default router;
