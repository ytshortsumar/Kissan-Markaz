import crypto from "node:crypto";
import mongoose from "mongoose";
import RateLimitEntry from "../models/RateLimitEntry.js";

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
} = {}) {
  return async (req, res, next) => {
    const now = Date.now();
    const identity =
      keyByUser && req.user?._id
        ? `user:${req.user._id}`
        : `ip:${req.ip || req.socket?.remoteAddress || "unknown"}`;
    const key = `${namespace}:${identity}`;

    if (mongoose.connection.readyState !== 1) {
      const entry = fallbackHits.get(key);
      if (!entry || now > entry.resetAt) {
        fallbackHits.set(key, { count: 1, resetAt: now + windowMs });
        return next();
      }
      if (entry.count >= max) {
        const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
        res.setHeader("Retry-After", String(retryAfterSec));
        return res.status(429).json({
          message: `${message} (Retry in ${retryAfterSec}s)`,
          retryAfterSeconds: retryAfterSec,
        });
      }
      entry.count += 1;
      return next();
    }

    try {
      const nowDate = new Date(now);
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
