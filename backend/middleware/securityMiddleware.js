import { reportSecurityIncident } from "../utils/securityAlertHelper.js";

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const XSS_PATTERN =
  /<\s*script\b|<\/\s*script\s*>|\bon(?:error|load|click|mouseover|focus)\s*=|\bjavascript\s*:/i;

const PROBE_URL_PATTERN =
  /(?:\.\.[/\\]|%2e%2e|%252e|\/\.env\b|\/\.git\b|wp-login\.php|xmlrpc\.php|phpmyadmin)/i;

function inspectValue(value, path = "", depth = 0) {
  if (depth > 10 || value === null || value === undefined) return null;

  if (typeof value === "string") {
    if (XSS_PATTERN.test(value)) {
      return { type: "XSS_PAYLOAD_BLOCKED", field: path || "input" };
    }
    return null;
  }

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      const hit = inspectValue(value[i], `${path}[${i}]`, depth + 1);
      if (hit) return hit;
    }
    return null;
  }

  if (typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (key.startsWith("$") || DANGEROUS_KEYS.has(key)) {
        return {
          type: "NOSQL_OR_PROTO_INJECTION_BLOCKED",
          field: path ? `${path}.${key}` : key,
        };
      }
      const hit = inspectValue(
        value[key],
        path ? `${path}.${key}` : key,
        depth + 1,
      );
      if (hit) return hit;
    }
  }

  return null;
}

/**
 * Adds baseline defensive HTTP headers without external dependencies.
 */
export function securityHeaders(req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(self)",
  );
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  res.setHeader("X-XSS-Protection", "0");

  if (
    process.env.NODE_ENV === "production" ||
    req.headers["x-forwarded-proto"] === "https"
  ) {
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains",
    );
  }
  next();
}

/**
 * Detects & blocks NoSQL operator injection ($gt/$where), prototype pollution,
 * script-tag XSS payloads, and common path-traversal / scanner probes.
 */
export function sanitizeAndDetectAttacks(req, res, next) {
  const url = req.originalUrl || req.url || "";
  if (PROBE_URL_PATTERN.test(url)) {
    reportSecurityIncident({
      req,
      action: "SUSPICIOUS_URL_PROBE_BLOCKED",
      severity: "warning",
      details: `Scanner or traversal URL blocked: ${url.slice(0, 160)}`,
    }).catch(() => {});
    return res.status(403).json({ message: "Forbidden request" });
  }

  const sources = [
    ["query", req.query],
    ["params", req.params],
    ["body", req.body],
  ];

  for (const [sourceName, container] of sources) {
    if (!container || typeof container !== "object") continue;
    const hit = inspectValue(container, sourceName);
    if (hit) {
      reportSecurityIncident({
        req,
        userId: req.user?._id,
        action: hit.type,
        severity: "critical",
        details: `Malicious payload detected in ${hit.field}`,
      }).catch(() => {});
      return res.status(400).json({
        message: "Request rejected due to unsafe characters or operators.",
      });
    }
  }

  return next();
}
