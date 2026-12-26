import jwt from "jsonwebtoken";
import User from "../models/User.js";
import {
  isFirebaseConfigured,
  verifyFirebaseToken,
} from "../config/firebaseAdmin.js";
import {
  getClientIp,
  reportSecurityIncident,
  sendSecurityAlertDirect,
} from "../utils/securityAlertHelper.js";

const invalidTokenCounter = new Map();

function trackInvalidAuthAttempt(req, reason) {
  const isAdminPath =
    String(req.originalUrl || "").startsWith("/api/admin") ||
    String(req.originalUrl || "").startsWith("/api/getUser") ||
    String(req.originalUrl || "").startsWith("/api/audit-log");
  if (!isAdminPath) return;

  const ip = getClientIp(req);
  const now = Date.now();
  const prev = invalidTokenCounter.get(ip);
  const nextEntry =
    !prev || now > prev.resetAt
      ? { count: 1, resetAt: now + 5 * 60 * 1000 }
      : { count: prev.count + 1, resetAt: prev.resetAt };
  invalidTokenCounter.set(ip, nextEntry);

  if (nextEntry.count >= 5) {
    reportSecurityIncident({
      req,
      action: "INVALID_TOKEN_PROBING",
      severity: "warning",
      cooldownMs: 0,
      details: `${nextEntry.count} invalid auth token attempts on Admin route in 5m (${reason})`,
    }).catch(() => {});
  }
}

export const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || "";

    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Not authorized, please log in",
      });
    }

    const token = authHeader.split(" ")[1];
    let user = null;

    if (isFirebaseConfigured()) {
      try {
        const decodedFirebase = await verifyFirebaseToken(token);
        if (decodedFirebase) {
          user = await User.findOne({
            $or: [
              { firebaseUid: decodedFirebase.uid },
              ...(decodedFirebase.email
                ? [{ email: decodedFirebase.email.toLowerCase() }]
                : []),
            ],
          }).select("-password");
        }
      } catch {
        // Fallback to local JWT verification if token is a local JWT
      }
    }

    if (!user && process.env.JWT_SECRET_KEY) {
      const decodedJwt = jwt.verify(token, process.env.JWT_SECRET_KEY);
      user = await User.findById(decodedJwt.id).select("-password");
    }

    if (!user) {
      trackInvalidAuthAttempt(req, "unknown_user_or_unverified_token");
      return res.status(401).json({
        message: "User account not found",
      });
    }

    if (user.accountStatus === "suspended") {
      return res.status(403).json({
        message: "Your account is suspended. Please contact support.",
      });
    }

    req.user = user;
    next();
  } catch {
    trackInvalidAuthAttempt(req, "malformed_or_forged_jwt");
    return res.status(401).json({
      message: "Invalid or expired session, please log in again",
    });
  }
};

export const authorizeRoles = (...roles) => {
  return async (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      const url = String(req.originalUrl || "");
      const isAdminRoute =
        url.startsWith("/api/admin") ||
        url.startsWith("/api/getUser") ||
        url.startsWith("/api/audit-log") ||
        (roles.length === 1 && roles[0] === "admin");

      if (isAdminRoute) {
        await sendSecurityAlertDirect({
          req,
          userId: req.user?._id,
          actorEmail: req.user?.email,
          actorRole: req.user?.role || "anonymous",
          outcome: "BLOCKED (403)",
          action: "UNAUTHORIZED_ADMIN_ACCESS_ATTEMPT",
          title: "Unauthorized Admin Route Access Attempt (403)",
          severity: "critical",
          skipCooldown: true,
          details: `User (${req.user?.email || "anonymous"}, role "${req.user?.role || "none"}") attempted to access Admin-only route`,
        }).catch(() => {});
      }
      return res.status(403).json({
        message: "You do not have permission to perform this action",
      });
    }
    return next();
  };
};
