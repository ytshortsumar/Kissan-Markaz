import express from "express";
import { getUser } from "../../controllers/User/get_User.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";

const router = express.Router();

router.get("/getUser", protect, authorizeRoles("admin"), getUser);

export default router;
