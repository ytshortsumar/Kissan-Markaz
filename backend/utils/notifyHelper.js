import Notification from "../models/Notification.js";
import User from "../models/User.js";
import { sendAlertEmail } from "./emailHelper.js";

/**
 * Creates an in-app Notification, awaits transactional email delivery,
 * and records exact email delivery status on the Notification document.
 */
export async function createUserNotification({
  userId,
  title,
  message,
  type = "system",
  relatedBooking,
  emailSubject,
}) {
  if (!userId || !title || !message) return null;

  const notification = await Notification.create({
    user: userId,
    title,
    message,
    type,
    ...(relatedBooking ? { relatedBooking } : {}),
  });

  try {
    const recipient = await User.findById(userId)
      .select("email name")
      .lean();
    if (recipient?.email) {
      const result = await sendAlertEmail({
        to: recipient.email,
        subject: emailSubject || `Kissan Markaz: ${title}`,
        text: `Assalam-o-Alaikum ${recipient.name || "User"},\n\n${message}\n\nOpen your dashboard to view full details: https://kissanmarkaz-website.web.app/dashboard`,
      });
      await Notification.findByIdAndUpdate(notification._id, {
        recipientEmail: recipient.email,
        emailStatus: result?.sent ? "sent" : "failed",
        emailProvider: result?.provider || "",
        emailError: result?.sent ? "" : result?.reason || "unknown_error",
      }).catch(() => {});

      if (result && !result.sent) {
        console.warn("Notification email skipped/failed:", recipient.email, result);
      }
    }
  } catch (err) {
    console.error("Notification email lookup/send error:", err.message);
    await Notification.findByIdAndUpdate(notification._id, {
      emailStatus: "failed",
      emailError: err.message,
    }).catch(() => {});
  }

  return notification;
}

export async function notifyAllAdmins({
  title,
  message,
  type = "system",
  relatedBooking,
  emailSubject,
}) {
  const admins = await User.find({ role: "admin" }).select("_id").lean();
  await Promise.all(
    admins.map((adm) =>
      createUserNotification({
        userId: adm._id,
        title,
        message,
        type,
        relatedBooking,
        emailSubject,
      }).catch(() => {}),
    ),
  );
}
