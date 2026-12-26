import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../../models/User.js";
import { getMaintenanceConfig } from "../../middleware/maintenanceMiddleware.js";
import {
  getClientIp,
  reportSecurityIncident,
} from "../../utils/securityAlertHelper.js";

const failedLoginsByIp = new Map();

function recordFailedLogin(req, email) {
  const ip = getClientIp(req);
  const now = Date.now();
  const prev = failedLoginsByIp.get(ip);
  const next =
    !prev || now > prev.resetAt
      ? { count: 1, resetAt: now + 10 * 60 * 1000 }
      : { count: prev.count + 1, resetAt: prev.resetAt };
  failedLoginsByIp.set(ip, next);

  if (next.count >= 5) {
    reportSecurityIncident({
      req,
      action: "BRUTE_FORCE_LOGIN_ATTEMPTS",
      severity: "critical",
      details: `${next.count} failed login attempts in 10m targeting "${email || "unknown"}"`,
    }).catch(() => {});
  }
}

export const LoginUser = async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    const userExist = await User.findOne({ email });

    if (!userExist) {
      recordFailedLogin(req, email);
      return res.status(404).json({
        message: "User Not Found",
      });
    }

    if (userExist.accountStatus === "suspended") {
      return res.status(403).json({
        message: "Your account is suspended. Please contact support.",
      });
    }

    const maintenance = await getMaintenanceConfig();
    if (maintenance.maintenanceMode && userExist.role !== "admin") {
      return res.status(503).json({
        maintenanceMode: true,
        message:
          "Website is currently under scheduled maintenance. Only Admin login is permitted.",
      });
    }

    if (!userExist.password) {
      return res.status(400).json({
        message: "This account uses Google / Firebase sign-in. Please continue with Google or reset your password.",
      });
    }

    const isMatch = await bcrypt.compare(password, userExist.password);
    if (!isMatch) {
      recordFailedLogin(req, email);
      return res.status(400).json({
        message: "Invalid Credentials",
      });
    }

    const token = jwt.sign(
      { id: userExist._id, role: userExist.role },
      process.env.JWT_SECRET_KEY,
      { expiresIn: "7d" },
    );

    return res.status(200).json({
      message: "Login Successful",
      token,
      user: {
        _id: userExist._id,
        userCode: userExist.userCode,
        name: userExist.name,
        email: userExist.email,
        phone: userExist.phone,
        role: userExist.role,
        province: userExist.province,
        district: userExist.district,
        tehsil: userExist.tehsil,
        address: userExist.address,
        location: userExist.location,
        favorites: userExist.favorites || [],
        isVerified: userExist.isVerified,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
