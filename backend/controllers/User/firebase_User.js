import User from "../../models/User.js";
import { validateDgKhanDivision } from "../../utils/regionHelper.js";
import { createUserNotification } from "../../utils/notifyHelper.js";
import { getMaintenanceConfig } from "../../middleware/maintenanceMiddleware.js";
import { sendSecurityAlertDirect } from "../../utils/securityAlertHelper.js";
import {
  isFirebaseConfigured,
  verifyFirebaseToken,
} from "../../config/firebaseAdmin.js";

export const firebaseSync = async (req, res) => {
  try {
    if (!isFirebaseConfigured()) {
      return res.status(400).json({
        message: "Firebase Admin is not configured on the server",
      });
    }

    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Missing Firebase ID token" });
    }

    const idToken = authHeader.split(" ")[1];
    const decoded = await verifyFirebaseToken(idToken);
    if (!decoded || !decoded.email) {
      return res.status(401).json({ message: "Invalid Firebase ID token" });
    }

    const email = decoded.email.toLowerCase();
    const isSignup = req.body.mode === "signup";
    const requestedRole = req.body.role;

    if (isSignup && !["farmer", "owner", "operator"].includes(requestedRole)) {
      return res.status(400).json({
        message: "Please select a valid role (farmer, owner, or operator)",
      });
    }

    let user = await User.findOne({
      $or: [{ firebaseUid: decoded.uid }, { email }],
    });

    const maintenance = await getMaintenanceConfig();
    if (maintenance.maintenanceMode && (!user || user.role !== "admin")) {
      return res.status(503).json({
        maintenanceMode: true,
        message:
          "Website is currently under scheduled maintenance. Only Admin login is permitted.",
      });
    }

    if (!user) {
      const regionCheck = validateDgKhanDivision({
        province: req.body.province?.trim() || "Punjab",
        district: req.body.district?.trim() || "Dera Ghazi Khan",
        location: req.body.address?.trim(),
        locationGeo: req.body.location,
      });
      if (!regionCheck.valid) {
        return res.status(400).json({ message: regionCheck.message });
      }

      const safeRole = ["farmer", "owner", "operator"].includes(requestedRole)
        ? requestedRole
        : "farmer";

      user = await User.create({
        firebaseUid: decoded.uid,
        name: req.body.name?.trim() || decoded.name || email.split("@")[0],
        email,
        phone: req.body.phone?.trim(),
        role: safeRole,
        province: req.body.province?.trim() || "Punjab",
        district: req.body.district?.trim() || "Dera Ghazi Khan",
        tehsil: req.body.tehsil?.trim(),
        address: req.body.address?.trim(),
        location: req.body.location,
        isVerified: Boolean(decoded.email_verified),
      });

      await createUserNotification({
        userId: user._id,
        title: "Welcome to Kissan Markaz",
        message: `Your ${user.role} account (${user.userCode || ""}) is ready for ${user.district || "Dera Ghazi Khan"}. Open your Dashboard to submit KYC documents.`,
        type: "system",
        emailSubject: `Welcome to Kissan Markaz (${user.userCode || user.role})`,
      }).catch(() => {});
    } else if (isSignup) {
      if (user.firebaseUid) {
        return res.status(409).json({
          message: "An account with this email already exists. Please log in.",
        });
      }
      // If an unlinked local record existed before Firebase signup (and isn't admin),
      // bind Firebase UID and honor the role chosen in the signup form.
      user.firebaseUid = decoded.uid;
      if (user.role !== "admin") {
        user.role = requestedRole;
      }
      if (req.body.name) user.name = req.body.name.trim();
      if (req.body.phone) user.phone = req.body.phone.trim();
      if (req.body.province) user.province = req.body.province.trim();
      if (req.body.district) user.district = req.body.district.trim();
      if (req.body.tehsil) user.tehsil = req.body.tehsil.trim();
      if (req.body.address) user.address = req.body.address.trim();
      if (req.body.location) user.location = req.body.location;
      await user.save();
    } else {
      if (!user.firebaseUid) user.firebaseUid = decoded.uid;
      if (decoded.email_verified && !user.isVerified) user.isVerified = true;
      await user.save();
    }

    if (user.accountStatus === "suspended") {
      if (user.role === "admin") {
        await sendSecurityAlertDirect({
          req,
          userId: user._id,
          actorEmail: user.email,
          actorRole: "admin",
          outcome: "FAILED",
          action: "ADMIN_LOGIN_FAILED",
          title: "Admin login failed",
          severity: "critical",
          skipCooldown: true,
          details: "Suspended admin account attempted Firebase sign-in",
        }).catch(() => {});
      }
      return res.status(403).json({
        message: "Your account is suspended. Please contact support.",
      });
    }

    if (user.role === "admin") {
      await sendSecurityAlertDirect({
        req,
        userId: user._id,
        actorEmail: user.email,
        actorRole: "admin",
        outcome: "SUCCESS",
        action: "ADMIN_LOGIN_SUCCESS",
        title: "Admin logged in",
        severity: "info",
        skipCooldown: true,
        details: "Admin logged in via Firebase Authentication",
      }).catch(() => {});
    }

    const safeUser = await User.findById(user._id)
      .select("-password")
      .populate("favorites", "name category location pricePerDay pricePerHour images");

    return res.status(200).json({
      message: "Account synced successfully",
      user: safeUser,
    });
  } catch (error) {
    console.error("Firebase sync error:", error);

    return res.status(401).json({
      message: "Unable to verify Firebase session",
    });
  }
};

export const toggleFavorite = async (req, res) => {
  try {
    const equipmentId = req.params.equipmentId;
    const user = await User.findById(req.user._id);

    const exists = user.favorites.some(
      (id) => String(id) === String(equipmentId),
    );
    if (exists) {
      user.favorites = user.favorites.filter(
        (id) => String(id) !== String(equipmentId),
      );
    } else {
      user.favorites.push(equipmentId);
    }

    await user.save();
    const populated = await User.findById(user._id)
      .select("-password")
      .populate("favorites", "name category location pricePerDay pricePerHour images");

    return res.status(200).json({
      message: exists ? "Removed from favorites" : "Saved to favorites",
      favorites: populated.favorites,
      user: populated,
    });
  } catch (error) {
    console.error("Toggle favorite error:", error);
    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
