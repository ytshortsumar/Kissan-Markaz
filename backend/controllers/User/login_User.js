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

    if (userExist.lockUntil && new Date(userExist.lockUntil).getTime() > Date.now()) {
      const minsLeft = Math.max(
        1,
        Math.ceil((new Date(userExist.lockUntil).getTime() - Date.now()) / 60000),
      );
      return res.status(423).json({
        message: `Account temporarily locked due to multiple failed login attempts. Try again in ${minsLeft} minute(s).`,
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
      const nextAttempts = (userExist.failedLoginAttempts || 0) + 1;
      const updatePayload = { failedLoginAttempts: nextAttempts };
      if (nextAttempts >= 5) {
        updatePayload.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
        reportSecurityIncident({
          req,
          userId: userExist._id,
          action: "ACCOUNT_LOCKOUT_TRIGGERED",
          severity: "critical",
          details: `Account "${email}" locked for 15m after ${nextAttempts} wrong password attempts`,
        }).catch(() => {});
      }
      await User.findByIdAndUpdate(userExist._id, updatePayload).catch(() => {});
      recordFailedLogin(req, email);
      return res.status(nextAttempts >= 5 ? 423 : 400).json({
        message:
          nextAttempts >= 5
            ? "Too many wrong password attempts. Account locked for 15 minutes."
            : "Invalid Credentials",
      });
    }

    if (userExist.failedLoginAttempts > 0 || userExist.lockUntil) {
      await User.findByIdAndUpdate(userExist._id, {
        failedLoginAttempts: 0,
        $unset: { lockUntil: 1 },
      }).catch(() => {});
    }

    const token = jwt.sign(
      { id: userExist._id, role: userExist.role },
      process.env.JWT_SECRET_KEY,
      { expiresIn: "12h" },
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
