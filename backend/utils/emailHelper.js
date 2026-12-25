import nodemailer from "nodemailer";

let cachedTransporter = null;

function getSenderAddress() {
  const fromEnv = process.env.SMTP_FROM?.trim();
  const userEnv = process.env.SMTP_USER?.trim();
  if (fromEnv) return fromEnv;
  if (userEnv) return `"Kissan Markaz" <${userEnv}>`;
  return `"Kissan Markaz" <no-reply@kissanmarkaz.pk>`;
}

function parseFromHeader(fromStr) {
  const match = String(fromStr).match(/^(?:"?([^"]*)"?\s*)?<([^>]+)>$/);
  if (match) {
    return { name: (match[1] || "Kissan Markaz").trim(), email: match[2].trim() };
  }
  return { name: "Kissan Markaz", email: String(fromStr).trim() };
}

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const port = Number(process.env.SMTP_PORT) || 587;

  if (!host || !user || !pass) {
    return null;
  }

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
    auth: { user, pass },
  });

  return cachedTransporter;
}

export function getActiveEmailProvider() {
  if (process.env.BREVO_API_KEY?.trim()) return "brevo_https";
  if (process.env.RESEND_API_KEY?.trim()) return "resend_https";
  if (process.env.EMAIL_WEBHOOK_URL?.trim()) return "webhook_https";
  if (
    process.env.SMTP_HOST?.trim() &&
    process.env.SMTP_USER?.trim() &&
    process.env.SMTP_PASS?.trim()
  ) {
    return "smtp";
  }
  return "none";
}

export function isEmailConfigured() {
  return getActiveEmailProvider() !== "none";
}

export function getEmailStatus() {
  const provider = getActiveEmailProvider();
  const isRender = Boolean(process.env.RENDER || process.env.RENDER_EXTERNAL_URL);
  return {
    configured: provider !== "none",
    provider,
    from: getSenderAddress(),
    renderSmtpWarning:
      isRender && provider === "smtp"
        ? "Render Free Tier blocks outbound SMTP ports (25, 465, 587). Add BREVO_API_KEY or EMAIL_WEBHOOK_URL (HTTPS port 443) for live emails."
        : "",
  };
}

function buildDefaultHtml(text) {
  return `<div style="font-family:Arial,sans-serif;max-width:560px;line-height:1.6;color:#132a1d;background:#faf8f3;padding:24px;border:1px solid #e6e1d6;border-radius:8px;">
    <h2 style="color:#132a1d;margin:0 0 12px;border-bottom:2px solid #1e6b3e;padding-bottom:8px;">Kissan Markaz</h2>
    <p style="margin:0 0 16px;">${String(text || "").replace(/\n/g, "<br/>")}</p>
    <p style="font-size:12px;color:#5a665d;margin:0;border-top:1px solid #e6e1d6;padding-top:12px;">
      Dera Ghazi Khan Division Agricultural Machinery Marketplace · <a href="https://kissanmarkaz-website.web.app" style="color:#1e6b3e;">Open Website</a>
    </p>
  </div>`;
}

async function sendViaBrevo({ to, subject, text, html, from }) {
  const sender = parseFromHeader(from);
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key": process.env.BREVO_API_KEY.trim(),
    },
    body: JSON.stringify({
      sender,
      to: [{ email: to }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Brevo HTTP ${res.status}`);
  }
  return { sent: true, provider: "brevo_https", messageId: data.messageId || "brevo-ok" };
}

async function sendViaResend({ to, subject, text, html, from }) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      html,
      text,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Resend HTTP ${res.status}`);
  }
  return { sent: true, provider: "resend_https", messageId: data.id || "resend-ok" };
}

async function sendViaWebhook({ to, subject, text, html }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(process.env.EMAIL_WEBHOOK_URL.trim(), {
      method: "POST",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        secret: process.env.EMAIL_WEBHOOK_SECRET?.trim() || "",
        to,
        subject,
        text,
        html,
      }),
    });
    const rawText = await res.text();
    let data = null;
    try {
      data = JSON.parse(rawText);
    } catch {
      const cleanSnippet = rawText.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 180);
      throw new Error(
        `Webhook returned non-JSON (HTTP ${res.status}, url: ${res.url}): ${cleanSnippet || "empty response"}`,
      );
    }
    if (!res.ok || !data || data.ok !== true) {
      throw new Error(
        data?.error || data?.message || `Webhook rejected request (HTTP ${res.status})`,
      );
    }
    return { sent: true, provider: "webhook_https", messageId: data.messageId || "webhook-ok" };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Sends a transactional alert email over HTTPS API (Render-safe) or SMTP fallback.
 */
export async function sendAlertEmail({ to, subject, text, html }) {
  if (!to) return { sent: false, reason: "missing_recipient" };

  const provider = getActiveEmailProvider();
  if (provider === "none") {
    return { sent: false, provider: "none", reason: "email_provider_not_configured" };
  }

  const from = getSenderAddress();
  const safeHtml = html || buildDefaultHtml(text);

  try {
    if (provider === "brevo_https") {
      return await sendViaBrevo({ to, subject, text, html: safeHtml, from });
    }
    if (provider === "resend_https") {
      return await sendViaResend({ to, subject, text, html: safeHtml, from });
    }
    if (provider === "webhook_https") {
      return await sendViaWebhook({ to, subject, text, html: safeHtml });
    }

    const transporter = getTransporter();
    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html: safeHtml,
    });
    return { sent: true, provider: "smtp", messageId: info.messageId };
  } catch (error) {
    console.error(`Email delivery failed (${provider}) to ${to}:`, error.message);
    return { sent: false, provider, reason: error.message };
  }
}
