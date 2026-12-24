import express from "express";
import {
  addOperator,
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

export default router;
