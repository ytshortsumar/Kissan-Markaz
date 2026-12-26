import mongoose from "mongoose";
import AuditLog from "../models/AuditLog.js";
import RateLimitEntry from "../models/RateLimitEntry.js";
import { notifyAllAdmins } from "./notifyHelper.js";

const fallbackCooldowns = new Map();

export function getClientIp(req) {
  if (!req) return "unknown";
  const forwarded = req.headers?.["x-forwarded-for"];
  if (forwarded) {
    return String(forwarded).split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
}

async function shouldSendAlertEmail(lockKey, cooldownMs) {
  const now = Date.now();
  if (mongoose.connection.readyState !== 1) {
    const expiresAt = fallbackCooldowns.get(lockKey) || 0;
    if (now < expiresAt) return false;
    fallbackCooldowns.set(lockKey, now + cooldownMs);
    return true;
  }

  try {
    const existing = await RateLimitEntry.findOne({ key: lockKey }).lean();
    if (existing && new Date(existing.resetAt).getTime() > now) {
      return false;
    }
    const resetAt = new Date(now + cooldownMs);
    await RateLimitEntry.findOneAndUpdate(
      { key: lockKey },
      { count: 1, resetAt, expiresAt: resetAt },
      { upsert: true },
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Records a security incident in AuditLog and dispatches a throttled
 * in-app notification + email alert to all Admins so attackers cannot email-bomb.
 */
export async function reportSecurityIncident({
  req,
  userId,
  action,
  targetType = "Security",
  targetId,
  details = "",
  severity = "warning",
  cooldownMs = 15 * 60 * 1000,
}) {
  const ip = getClientIp(req);
  const method = req?.method || "";
  const url = req?.originalUrl || req?.url || "";
  const ua = String(req?.headers?.["user-agent"] || "").slice(0, 140);
  const fullDetails = [
    details,
    ip ? `IP: ${ip}` : "",
    method && url ? `Endpoint: ${method} ${url}` : "",
    ua ? `Agent: ${ua}` : "",
  ]
    .filter(Boolean)
    .join(" | ")
    .slice(0, 800);

  if (mongoose.connection.readyState === 1) {
    await AuditLog.create({
      ...(userId ? { performedBy: userId } : {}),
      action,
      targetType,
      ...(targetId ? { targetId } : {}),
      ipAddress: ip,
      severity,
      details: fullDetails,
    }).catch((err) => {
      console.error("Security AuditLog error:", err.message);
    });
  }

  const lockKey = `sec_alert:${action}:${ip}`;
  const allowNotify = await shouldSendAlertEmail(lockKey, cooldownMs);
  if (!allowNotify) return { logged: true, notified: false };

  const label = action.replace(/_/g, " ");
  const title = `Security Alert: ${label}`;
  const message = `Potential attack or suspicious activity blocked.\n\nType: ${label} (${severity.toUpperCase()})\nDetails: ${fullDetails}\nTime: ${new Date().toISOString()}`;

  if (mongoose.connection.readyState !== 1) {
    return { logged: false, notified: false };
  }

  await notifyAllAdmins({
    title,
    message,
    type: "system",
    emailSubject: `[Kissan Markaz Security] ${label}`,
  }).catch((err) => {
    console.error("Admin security alert notification error:", err.message);
  });

  return { logged: true, notified: true };
}
