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
import { createRateLimiter } from "../../middleware/rateLimitMiddleware.js";

const router = express.Router();

const operatorWriteLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 25,
  keyByUser: true,
  namespace: "operator_write",
  message: "Too many operator profile updates. Please wait a few minutes.",
});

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
  operatorWriteLimiter,
  addOperator,
);
router.patch(
  "/me",
  protect,
  authorizeRoles("operator", "admin"),
  operatorWriteLimiter,
  addOperator,
);
router.post(
  "/services",
  protect,
  authorizeRoles("operator", "admin"),
  operatorWriteLimiter,
  addOperatorService,
);
router.patch(
  "/services/:serviceId",
  protect,
  authorizeRoles("operator", "admin"),
  operatorWriteLimiter,
  updateOperatorService,
);
router.delete(
  "/services/:serviceId",
  protect,
  authorizeRoles("operator", "admin"),
  operatorWriteLimiter,
  deleteOperatorService,
);

export default router;
