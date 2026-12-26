import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../../models/User.js";
import { getMaintenanceConfig } from "../../middleware/maintenanceMiddleware.js";
import { sendSecurityAlertDirect } from "../../utils/securityAlertHelper.js";

async function sendAdminFailedAlert(req, adminUser, reasonText) {
  await sendSecurityAlertDirect({
    req,
    userId: adminUser?._id,
    actorEmail: adminUser?.email || req.body?.email?.trim()?.toLowerCase(),
    actorRole: "admin",
    outcome: "FAILED",
    action: "ADMIN_LOGIN_FAILED",
    title: "Admin login failed",
    severity: "critical",
    skipCooldown: true,
    details: reasonText,
  }).catch(() => {});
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
      return res.status(404).json({
        message: "User Not Found",
      });
    }

    const isAdminAccount = userExist.role === "admin";

    if (userExist.accountStatus === "suspended") {
      if (isAdminAccount) {
        await sendAdminFailedAlert(req, userExist, "Suspended admin account login blocked");
      }
      return res.status(403).json({
        message: "Your account is suspended. Please contact support.",
      });
    }

    if (userExist.lockUntil && new Date(userExist.lockUntil).getTime() > Date.now()) {
      const minsLeft = Math.max(
        1,
        Math.ceil((new Date(userExist.lockUntil).getTime() - Date.now()) / 60000),
      );
      if (isAdminAccount) {
        await sendAdminFailedAlert(
          req,
          userExist,
          `Admin login attempted during 15m temporary account lockout (${minsLeft}m left)`,
        );
      }
      return res.status(423).json({
        message: `Account temporarily locked due to multiple failed login attempts. Try again in ${minsLeft} minute(s).`,
      });
    }

    const maintenance = await getMaintenanceConfig();
    if (maintenance.maintenanceMode && !isAdminAccount) {
      return res.status(503).json({
        maintenanceMode: true,
        message:
          "Website is currently under scheduled maintenance. Only Admin login is permitted.",
      });
    }

    // For Firebase-managed accounts (including Admin), fallback POST /api/auth/login
    // runs when Firebase Auth rejected the credentials (e.g., wrong password).
    if (!userExist.password) {
      if (isAdminAccount) {
        const nextAttempts = (userExist.failedLoginAttempts || 0) + 1;
        const updatePayload = { failedLoginAttempts: nextAttempts };
        if (nextAttempts >= 5) {
          updatePayload.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
        }
        await User.findByIdAndUpdate(userExist._id, updatePayload).catch(() => {});
        await sendAdminFailedAlert(
          req,
          userExist,
          `Wrong password or invalid credentials entered for Admin account (attempt #${nextAttempts})`,
        );
      }
      return res.status(400).json({
        message: "Invalid email or password.",
      });
    }

    const isMatch = await bcrypt.compare(password, userExist.password);
    if (!isMatch) {
      const nextAttempts = (userExist.failedLoginAttempts || 0) + 1;
      const updatePayload = { failedLoginAttempts: nextAttempts };
      if (nextAttempts >= 5) {
        updatePayload.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
      }
      await User.findByIdAndUpdate(userExist._id, updatePayload).catch(() => {});

      if (isAdminAccount) {
        await sendAdminFailedAlert(
          req,
          userExist,
          `Wrong password entered for Admin account (attempt #${nextAttempts}${
            nextAttempts >= 5 ? ", account locked 15m" : ""
          })`,
        );
      }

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

    if (isAdminAccount) {
      await sendSecurityAlertDirect({
        req,
        userId: userExist._id,
        actorEmail: userExist.email,
        actorRole: "admin",
        outcome: "SUCCESS",
        action: "ADMIN_LOGIN_SUCCESS",
        title: "Admin logged in",
        severity: "info",
        skipCooldown: true,
        details: "Admin logged in successfully",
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

/**
 * Called by frontend when Firebase Auth rejects login (e.g., auth/too-many-requests)
 * without triggering /api/auth/login. Only alerts if target email belongs to an Admin.
 */
export const reportAdminLoginFailure = async (req, res) => {
  try {
    const email = req.body?.email?.trim().toLowerCase();
    const code = String(req.body?.code || "auth_error").slice(0, 80);

    if (email) {
      const adminUser = await User.findOne({ email, role: "admin" })
        .select("_id email role")
        .lean();
      if (adminUser) {
        await sendAdminFailedAlert(
          req,
          adminUser,
          `Admin Firebase login failed (${code})`,
        );
      }
    }
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(200).json({ ok: true });
  }
};
