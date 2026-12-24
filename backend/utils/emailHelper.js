import nodemailer from "nodemailer";

let cachedTransporter = null;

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
    auth: { user, pass },
  });

  return cachedTransporter;
}

export function isEmailConfigured() {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim(),
  );
}

/**
 * Sends a transactional alert email without throwing onto caller flows.
 */
export async function sendAlertEmail({ to, subject, text, html }) {
  if (!to) return { sent: false, reason: "missing_recipient" };

  const transporter = getTransporter();
  if (!transporter) {
    return { sent: false, reason: "smtp_not_configured" };
  }

  const from =
    process.env.SMTP_FROM?.trim() ||
    `"Kissan Markaz" <${process.env.SMTP_USER.trim()}>`;

  try {
    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html:
        html ||
        `<div style="font-family:Arial,sans-serif;max-width:560px;line-height:1.5;color:#172318">
          <h2 style="color:#1c6b3a;margin-bottom:8px;">Kissan Markaz</h2>
          <p>${String(text || "").replace(/\n/g, "<br/>")}</p>
          <hr style="border:none;border-top:1px solid #e1e6e0;margin:16px 0"/>
          <p style="font-size:12px;color:#556657">Dera Ghazi Khan Agricultural Machinery Marketplace</p>
        </div>`,
    });
    return { sent: true, messageId: info.messageId };
  } catch (error) {
    console.error("Email alert delivery failed:", error.message);
    return { sent: false, reason: error.message };
  }
}
