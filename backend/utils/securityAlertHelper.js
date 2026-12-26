import mongoose from "mongoose";
import AuditLog from "../models/AuditLog.js";
import Notification from "../models/Notification.js";
import RateLimitEntry from "../models/RateLimitEntry.js";
import User from "../models/User.js";
import { sendAlertEmail } from "./emailHelper.js";

const DEFAULT_SECURITY_ALERT_EMAIL = "onlinemanagerhi@gmail.com";
const fallbackCooldowns = new Map();

export function getSecurityAlertRecipient() {
  return (
    process.env.SECURITY_ALERT_EMAIL?.trim() ||
    process.env.ADMIN_ALERT_EMAIL?.trim() ||
    DEFAULT_SECURITY_ALERT_EMAIL
  );
}

export function getClientIp(req) {
  if (!req) return "unknown";
  const forwarded = req.headers?.["x-forwarded-for"];
  let raw = forwarded
    ? String(forwarded).split(",")[0].trim()
    : req.ip || req.socket?.remoteAddress || "unknown";
  if (raw.startsWith("::ffff:")) {
    raw = raw.slice(7);
  }
  return raw;
}

export function formatPktDateTime(date = new Date()) {
  try {
    const formatted = new Intl.DateTimeFormat("en-PK", {
      timeZone: "Asia/Karachi",
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }).format(date);
    return `${formatted} PKT`;
  } catch {
    return `${new Date(date).toISOString()} (UTC)`;
  }
}

export function parseUserAgent(rawUa = "") {
  const ua = String(rawUa || "").trim();
  if (!ua) {
    return {
      deviceType: "Unknown",
      os: "Unknown OS",
      browser: "Unknown Client",
      raw: "Not provided",
    };
  }

  let deviceType = "Desktop";
  if (/ipad|tablet|playbook|silk/i.test(ua)) {
    deviceType = "Tablet";
  } else if (/mobile|iphone|ipod|android.*mobile|windows phone/i.test(ua)) {
    deviceType = "Mobile";
  } else if (/curl|postman|insomnia|node|python|httpclient|bot|crawler|spider/i.test(ua)) {
    deviceType = "API Client / Script";
  }

  let os = "Unknown OS";
  if (/windows nt 10\.0/i.test(ua)) os = "Windows 10/11";
  else if (/windows/i.test(ua)) os = "Windows";
  else if (/android\s*([\d.]+)?/i.test(ua)) {
    const m = ua.match(/android\s*([\d.]+)?/i);
    os = m?.[1] ? `Android ${m[1]}` : "Android";
  } else if (/iphone|ipad|ipod/i.test(ua)) {
    const m = ua.match(/os\s+([\d_]+)/i);
    os = m?.[1] ? `iOS ${m[1].replace(/_/g, ".")}` : "iOS";
  } else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";

  let browser = "Unknown Browser";
  if (/edg\/([\d.]+)/i.test(ua)) {
    browser = `Microsoft Edge ${ua.match(/edg\/([\d.]+)/i)?.[1] || ""}`.trim();
  } else if (/opr\/([\d.]+)|opera/i.test(ua)) {
    browser = "Opera";
  } else if (/chrome\/([\d.]+)/i.test(ua) && !/edg|opr/i.test(ua)) {
    browser = `Chrome ${ua.match(/chrome\/([\d.]+)/i)?.[1] || ""}`.trim();
  } else if (/firefox\/([\d.]+)/i.test(ua)) {
    browser = `Firefox ${ua.match(/firefox\/([\d.]+)/i)?.[1] || ""}`.trim();
  } else if (/safari\/([\d.]+)/i.test(ua) && !/chrome/i.test(ua)) {
    browser = "Safari";
  } else if (/curl/i.test(ua)) {
    browser = "curl CLI";
  } else if (/postman/i.test(ua)) {
    browser = "Postman";
  } else if (/node/i.test(ua)) {
    browser = "Node.js Client";
  } else if (/powershell/i.test(ua)) {
    browser = "PowerShell Client";
  }

  return { deviceType, os, browser, raw: ua.slice(0, 220) };
}

function isPrivateOrLocalIp(ip) {
  if (!ip || ip === "unknown") return true;
  if (ip === "::1" || ip === "127.0.0.1") return true;
  if (
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    ip.startsWith("169.254.") ||
    ip.startsWith("fc") ||
    ip.startsWith("fd")
  ) {
    return true;
  }
  const match172 = ip.match(/^172\.(\d+)\./);
  if (match172 && Number(match172[1]) >= 16 && Number(match172[1]) <= 31) {
    return true;
  }
  return false;
}

export async function lookupIpLocation(ip, req) {
  if (isPrivateOrLocalIp(ip)) {
    return "Localhost / Private Network";
  }

  const cfCountry = req?.headers?.["cf-ipcountry"];
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 2500);

  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    const data = await res.json().catch(() => null);
    if (data && data.success) {
      const parts = [data.city, data.region, data.country].filter(Boolean);
      const isp = data.connection?.isp ? ` (${data.connection.isp})` : "";
      if (parts.length > 0) {
        return `${parts.join(", ")}${isp}`;
      }
    }
  } catch {
    // Graceful fallback below
  } finally {
    clearTimeout(timeoutId);
  }

  if (cfCountry && cfCountry !== "XX") {
    return `Country: ${cfCountry}`;
  }
  return "Unknown Location";
}

async function shouldSendAlertEmail(lockKey, cooldownMs) {
  if (!cooldownMs || cooldownMs <= 0) return true;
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
    return true;
  }
}

function buildSecurityHtml({
  title,
  outcome,
  pktTime,
  ip,
  location,
  device,
  actorInfo,
  endpoint,
  details,
  severity,
}) {
  const isSuccess = outcome === "SUCCESS";
  const badgeBg = isSuccess ? "#e6f5ea" : "#fee2e2";
  const badgeColor = isSuccess ? "#1f6d3d" : "#991b1b";

  return `<div style="font-family:Arial,sans-serif;max-width:600px;line-height:1.55;color:#132a1d;background:#faf8f3;padding:24px;border:1px solid #d5e1d8;border-radius:10px;">
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #163624;padding-bottom:10px;margin-bottom:14px;">
      <strong style="font-size:18px;color:#132a1d;">Kissan Markaz Security Alert</strong>
      <span style="padding:4px 10px;border-radius:999px;background:${badgeBg};color:${badgeColor};font-size:12px;font-weight:700;">${outcome} (${severity.toUpperCase()})</span>
    </div>
    <h3 style="margin:0 0 12px;color:#132a1d;">${title}</h3>
    <table style="width:100%;border-collapse:collapse;font-size:13.5px;background:#ffffff;border:1px solid #dfe6de;border-radius:8px;">
      <tr><td style="padding:8px 12px;border-bottom:1px solid #eef2ed;font-weight:700;width:155px;">Status</td><td style="padding:8px 12px;border-bottom:1px solid #eef2ed;"><strong>${title} (${outcome})</strong></td></tr>
      <tr><td style="padding:8px 12px;border-bottom:1px solid #eef2ed;font-weight:700;">Date &amp; Time (PKT)</td><td style="padding:8px 12px;border-bottom:1px solid #eef2ed;">${pktTime}</td></tr>
      <tr><td style="padding:8px 12px;border-bottom:1px solid #eef2ed;font-weight:700;">IP Address</td><td style="padding:8px 12px;border-bottom:1px solid #eef2ed;">${ip}</td></tr>
      <tr><td style="padding:8px 12px;border-bottom:1px solid #eef2ed;font-weight:700;">Location (IP)</td><td style="padding:8px 12px;border-bottom:1px solid #eef2ed;">${location}</td></tr>
      <tr><td style="padding:8px 12px;border-bottom:1px solid #eef2ed;font-weight:700;">Device Type</td><td style="padding:8px 12px;border-bottom:1px solid #eef2ed;">${device.deviceType}</td></tr>
      <tr><td style="padding:8px 12px;border-bottom:1px solid #eef2ed;font-weight:700;">Operating System</td><td style="padding:8px 12px;border-bottom:1px solid #eef2ed;">${device.os}</td></tr>
      <tr><td style="padding:8px 12px;border-bottom:1px solid #eef2ed;font-weight:700;">Browser / Client</td><td style="padding:8px 12px;border-bottom:1px solid #eef2ed;">${device.browser}</td></tr>
      ${actorInfo ? `<tr><td style="padding:8px 12px;border-bottom:1px solid #eef2ed;font-weight:700;">Account</td><td style="padding:8px 12px;border-bottom:1px solid #eef2ed;">${actorInfo}</td></tr>` : ""}
      ${endpoint ? `<tr><td style="padding:8px 12px;border-bottom:1px solid #eef2ed;font-weight:700;">Endpoint</td><td style="padding:8px 12px;border-bottom:1px solid #eef2ed;">${endpoint}</td></tr>` : ""}
      <tr><td style="padding:8px 12px;font-weight:700;">Details</td><td style="padding:8px 12px;">${details || "—"}</td></tr>
    </table>
    <p style="margin:12px 0 0;font-size:11.5px;color:#596c5e;">User-Agent: ${device.raw}</p>
  </div>`;
}

/**
 * Sends a rich Admin security alert with PKT timestamp, IP geolocation,
 * and parsed device details to onlinemanagerhi@gmail.com + Admin bell + AuditLog.
 * Pass skipCooldown: true (e.g., Admin login/fail, 403 Admin route) to send EVERY time.
 */
export async function sendSecurityAlertDirect({
  req,
  userId,
  actorEmail,
  actorRole,
  outcome = "BLOCKED",
  action,
  title,
  details = "",
  severity = "warning",
  skipCooldown = true,
  cooldownMs = 0,
}) {
  const ip = getClientIp(req);
  const pktTime = formatPktDateTime(new Date());
  const device = parseUserAgent(req?.headers?.["user-agent"]);
  const location = await lookupIpLocation(ip, req);
  const method = req?.method || "";
  const url = req?.originalUrl || req?.url || "";
  const endpoint = method && url ? `${method} ${url}` : "";
  const actorInfo = [actorEmail, actorRole].filter(Boolean).join(" · ");

  const fullAuditDetails = [
    `${title} (${outcome})`,
    actorInfo ? `Actor: ${actorInfo}` : "",
    details,
    `Time: ${pktTime}`,
    `IP: ${ip}`,
    `Location: ${location}`,
    `Device: ${device.deviceType} / ${device.os} / ${device.browser}`,
    endpoint ? `Endpoint: ${endpoint}` : "",
  ]
    .filter(Boolean)
    .join(" | ")
    .slice(0, 900);

  if (mongoose.connection.readyState === 1) {
    await AuditLog.create({
      ...(userId ? { performedBy: userId } : {}),
      action,
      targetType: "Security",
      ipAddress: ip,
      severity,
      details: fullAuditDetails,
    }).catch((err) => {
      console.error("Security AuditLog error:", err.message);
    });
  }

  if (!skipCooldown && cooldownMs > 0) {
    const allowed = await shouldSendAlertEmail(`sec_alert:${action}:${ip}`, cooldownMs);
    if (!allowed) return { logged: true, notified: false, emailSent: false };
  }

  const recipient = getSecurityAlertRecipient();
  const subject = `[Kissan Markaz Security] ${title}`;
  const textBody = [
    `${title} (${outcome})`,
    `Date & Time (PKT): ${pktTime}`,
    `IP Address: ${ip}`,
    `Location: ${location}`,
    `Device Type: ${device.deviceType}`,
    `Operating System: ${device.os}`,
    `Browser / Client: ${device.browser}`,
    actorInfo ? `Account: ${actorInfo}` : "",
    endpoint ? `Endpoint: ${endpoint}` : "",
    `Details: ${details || "—"}`,
    `Raw User-Agent: ${device.raw}`,
  ]
    .filter(Boolean)
    .join("\n");

  const htmlBody = buildSecurityHtml({
    title,
    outcome,
    pktTime,
    ip,
    location,
    device,
    actorInfo,
    endpoint,
    details,
    severity,
  });

  const emailResult = await sendAlertEmail({
    to: recipient,
    subject,
    text: textBody,
    html: htmlBody,
  });

  if (mongoose.connection.readyState === 1) {
    const admins = await User.find({ role: "admin" }).select("_id").lean();
    await Promise.all(
      admins.map((adm) =>
        Notification.create({
          user: adm._id,
          title: `${title} (${outcome})`,
          message: textBody,
          type: "system",
          recipientEmail: recipient,
          emailStatus: emailResult?.sent ? "sent" : "failed",
          emailProvider: emailResult?.provider || "",
          emailError: emailResult?.sent ? "" : emailResult?.reason || "unknown_error",
        }).catch(() => {}),
      ),
    );
  }

  return {
    logged: true,
    notified: true,
    emailSent: Boolean(emailResult?.sent),
    emailProvider: emailResult?.provider || "",
    emailError: emailResult?.reason || "",
    recipient,
  };
}

/**
 * Backward-compatible wrapper for general security events (injection/upload/etc.).
 */
export async function reportSecurityIncident({
  req,
  userId,
  action,
  details = "",
  severity = "warning",
  cooldownMs = 15 * 60 * 1000,
}) {
  const label = action.replace(/_/g, " ");
  return sendSecurityAlertDirect({
    req,
    userId,
    outcome: "BLOCKED",
    action,
    title: label,
    details,
    severity,
    skipCooldown: cooldownMs <= 0,
    cooldownMs,
  });
}
