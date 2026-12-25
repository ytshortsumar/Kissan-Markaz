import Notification from "../models/Notification.js";
import User from "../models/User.js";
import { sendAlertEmail } from "./emailHelper.js";

/**
 * Creates an in-app Notification and triggers a best-effort transactional email.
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

  User.findById(userId)
    .select("email name")
    .lean()
    .then(async (recipient) => {
      if (!recipient?.email) return;
      const result = await sendAlertEmail({
        to: recipient.email,
        subject: emailSubject || `Kissan Markaz: ${title}`,
        text: `Assalam-o-Alaikum ${recipient.name || "User"},\n\n${message}\n\nOpen your dashboard to view full details.`,
      });
      if (result && !result.sent) {
        console.warn("Notification email skipped/failed:", recipient.email, result);
      }
    })
    .catch((err) => {
      console.error("Notification email lookup error:", err.message);
    });

  return notification;
}
