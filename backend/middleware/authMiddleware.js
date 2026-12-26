import jwt from "jsonwebtoken";
import User from "../models/User.js";
import {
  isFirebaseConfigured,
  verifyFirebaseToken,
} from "../config/firebaseAdmin.js";
import {
  getClientIp,
  reportSecurityIncident,
} from "../utils/securityAlertHelper.js";

const invalidTokenCounter = new Map();

function trackInvalidAuthAttempt(req, reason) {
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
      details: `${nextEntry.count} invalid auth token attempts in 5m (${reason})`,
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
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      const isAdminRoute = String(req.originalUrl || "").startsWith("/api/admin");
      reportSecurityIncident({
        req,
        userId: req.user?._id,
        action: isAdminRoute
          ? "UNAUTHORIZED_ADMIN_ACCESS_ATTEMPT"
          : "UNAUTHORIZED_ROLE_ACCESS",
        severity: isAdminRoute ? "critical" : "warning",
        details: `User role "${req.user?.role || "anonymous"}" tried accessing [${roles.join(", ")}]-only route`,
      }).catch(() => {});
      return res.status(403).json({
        message: "You do not have permission to perform this action",
      });
    }
    next();
  };
};
