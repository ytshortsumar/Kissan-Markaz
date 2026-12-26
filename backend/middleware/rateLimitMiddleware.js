import crypto from "node:crypto";
import mongoose from "mongoose";
import RateLimitEntry from "../models/RateLimitEntry.js";
import { reportSecurityIncident } from "../utils/securityAlertHelper.js";

const fallbackHits = new Map();

/**
 * MongoDB-backed sliding/fixed window rate limiter safe across multiple instances.
 */
export function createRateLimiter({
  windowMs = 60_000,
  max = 10,
  message = "Too many requests. Please wait a moment and try again.",
  keyByUser = false,
  namespace = crypto.randomBytes(4).toString("hex"),
  alertOnLimit = false,
  severity = "warning",
  onLimit = null,
} = {}) {
  return async (req, res, next) => {
    const now = Date.now();
    const identity =
      keyByUser && req.user?._id
        ? `user:${req.user._id}`
        : `ip:${req.ip || req.socket?.remoteAddress || "unknown"}`;
    const key = `${namespace}:${identity}`;

    const notifyLimitHit = async (retryAfterSec) => {
      if (typeof onLimit === "function") {
        await onLimit(req, retryAfterSec).catch(() => {});
      }
      if (!alertOnLimit) return;
      await reportSecurityIncident({
        req,
        userId: req.user?._id,
        action: `RATE_LIMIT_${String(namespace).toUpperCase()}`,
        severity,
        details: `Rate limit exceeded (${max} max per ${Math.round(windowMs / 1000)}s). Retry-After: ${retryAfterSec}s`,
      }).catch(() => {});
    };

    if (mongoose.connection.readyState !== 1) {
      const entry = fallbackHits.get(key);
      if (!entry || now > entry.resetAt) {
        fallbackHits.set(key, { count: 1, resetAt: now + windowMs });
        return next();
      }
      if (entry.count >= max) {
        const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
        res.setHeader("Retry-After", String(retryAfterSec));
        await notifyLimitHit(retryAfterSec);
        return res.status(429).json({
          message: `${message} (Retry in ${retryAfterSec}s)`,
          retryAfterSeconds: retryAfterSec,
        });
      }
      entry.count += 1;
      return next();
    }

    try {
      const existing = await RateLimitEntry.findOne({ key }).lean();

      if (!existing || new Date(existing.resetAt).getTime() <= now) {
        const resetAt = new Date(now + windowMs);
        await RateLimitEntry.findOneAndUpdate(
          { key },
          { count: 1, resetAt, expiresAt: resetAt },
          { upsert: true },
        );
        return next();
      }

      if (existing.count >= max) {
        const retryAfterSec = Math.max(
          1,
          Math.ceil((new Date(existing.resetAt).getTime() - now) / 1000),
        );
        res.setHeader("Retry-After", String(retryAfterSec));
        await notifyLimitHit(retryAfterSec);
        return res.status(429).json({
          message: `${message} (Retry in ${retryAfterSec}s)`,
          retryAfterSeconds: retryAfterSec,
        });
      }

      await RateLimitEntry.updateOne(
        { key, count: { $lt: max } },
        { $inc: { count: 1 } },
      );
      return next();
    } catch (error) {
      console.error("DB rate limiter warning:", error.message);
      return next();
    }
  };
}
