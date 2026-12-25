import jwt from "jsonwebtoken";
import PlatformSetting from "../models/PlatformSetting.js";
import User from "../models/User.js";
import {
  isFirebaseConfigured,
  verifyFirebaseToken,
} from "../config/firebaseAdmin.js";

let cachedSetting = null;
let cacheExpiresAt = 0;

export function invalidateMaintenanceCache() {
  cachedSetting = null;
  cacheExpiresAt = 0;
}

export async function getMaintenanceConfig() {
  if (process.env.MAINTENANCE_MODE === "true") {
    return {
      maintenanceMode: true,
      maintenanceTitle:
        process.env.MAINTENANCE_TITLE ||
        "Kissan Markaz is Under Scheduled Maintenance",
      maintenanceMessage:
        process.env.MAINTENANCE_MESSAGE ||
        "We are upgrading our machinery and operator services for Dera Ghazi Khan Division. We will be back shortly.",
      estimatedResumeAt: process.env.MAINTENANCE_RESUME_AT || "",
    };
  }

  const now = Date.now();
  if (cachedSetting && now < cacheExpiresAt) {
    return cachedSetting;
  }

  try {
    const doc = await PlatformSetting.findOne({ key: "global" }).lean();
    cachedSetting = {
      maintenanceMode: Boolean(doc?.maintenanceMode),
      maintenanceTitle:
        doc?.maintenanceTitle || "Kissan Markaz is Under Scheduled Maintenance",
      maintenanceMessage:
        doc?.maintenanceMessage ||
        "We are upgrading our machinery and operator services for Dera Ghazi Khan Division. We will be back shortly — thank you for your patience.",
      estimatedResumeAt: doc?.estimatedResumeAt || "",
    };
    cacheExpiresAt = now + 15_000;
    return cachedSetting;
  } catch {
    return {
      maintenanceMode: false,
      maintenanceTitle: "Kissan Markaz is Under Scheduled Maintenance",
      maintenanceMessage:
        "We are upgrading our machinery and operator services for Dera Ghazi Khan Division. We will be back shortly.",
      estimatedResumeAt: "",
    };
  }
}

async function isRequestFromAdmin(req) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) return false;
  const token = authHeader.split(" ")[1];
  try {
    let user = null;
    if (isFirebaseConfigured()) {
      const decoded = await verifyFirebaseToken(token).catch(() => null);
      if (decoded) {
        user = await User.findOne({
          $or: [
            { firebaseUid: decoded.uid },
            ...(decoded.email ? [{ email: decoded.email.toLowerCase() }] : []),
          ],
        })
          .select("role accountStatus")
          .lean();
      }
    }
    if (!user && process.env.JWT_SECRET_KEY) {
      const decodedJwt = jwt.verify(token, process.env.JWT_SECRET_KEY);
      user = await User.findById(decodedJwt.id)
        .select("role accountStatus")
        .lean();
    }
    return Boolean(user && user.role === "admin" && user.accountStatus !== "suspended");
  } catch {
    return false;
  }
}

const ALWAYS_ALLOWED_PREFIXES = [
  "/api/health",
  "/api/auth/login",
  "/api/auth/firebase-sync",
  "/api/auth/me",
  "/api/admin",
];

export async function maintenanceGuard(req, res, next) {
  if (req.path === "/" || !req.path.startsWith("/api/")) {
    return next();
  }

  if (ALWAYS_ALLOWED_PREFIXES.some((prefix) => req.path.startsWith(prefix))) {
    return next();
  }

  const config = await getMaintenanceConfig();
  if (!config.maintenanceMode) {
    return next();
  }

  if (await isRequestFromAdmin(req)) {
    return next();
  }

  return res.status(503).json({
    maintenanceMode: true,
    maintenanceTitle: config.maintenanceTitle,
    maintenanceMessage: config.maintenanceMessage,
    estimatedResumeAt: config.estimatedResumeAt,
    message:
      config.maintenanceMessage ||
      "Website is under scheduled maintenance. Please check back shortly.",
  });
}
