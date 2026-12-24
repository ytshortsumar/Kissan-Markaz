import jwt from "jsonwebtoken";
import User from "../models/User.js";
import {
  isFirebaseConfigured,
  verifyFirebaseToken,
} from "../config/firebaseAdmin.js";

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
    return res.status(401).json({
      message: "Invalid or expired session, please log in again",
    });
  }
};

export const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        message: "You do not have permission to perform this action",
      });
    }
    next();
  };
};
