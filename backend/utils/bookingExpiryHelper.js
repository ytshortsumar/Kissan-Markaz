import Booking from "../models/Booking.js";
import { createUserNotification } from "./notifyHelper.js";

export function getPendingExpiryHours() {
  const configured = Number(process.env.PENDING_BOOKING_EXPIRY_HOURS);
  if (!Number.isNaN(configured) && configured >= 1) {
    return configured;
  }
  return 6;
}

/**
 * Automatically expires pending bookings unanswered by the owner past PENDING_BOOKING_EXPIRY_HOURS (default 6h).
 */
export async function expireStalePendingBookings() {
  const expiryHours = getPendingExpiryHours();
  const cutoff = new Date(Date.now() - expiryHours * 60 * 60 * 1000);

  const staleBookings = await Booking.find({
    status: "pending",
    createdAt: { $lte: cutoff },
  })
    .select("_id bookingNumber farmer owner operator requestedMachineryType equipment")
    .populate("equipment", "name")
    .populate("operator", "user")
    .lean();

  if (staleBookings.length === 0) {
    return 0;
  }

  let expiredCount = 0;

  for (const bk of staleBookings) {
    const updated = await Booking.findOneAndUpdate(
      { _id: bk._id, status: "pending" },
      {
        status: "expired",
        cancellationReason: `Auto-expired: No response within ${expiryHours} hours`,
        $push: {
          statusHistory: {
            status: "expired",
            reason: `Auto-expired after ${expiryHours} hours without response`,
          },
        },
      },
      { returnDocument: "after" },
    );

    if (!updated) continue;
    expiredCount += 1;

    const providerId = bk.owner || bk.operator?.user;
    const itemName =
      bk.equipment?.name ||
      (bk.requestedMachineryType
        ? `${bk.requestedMachineryType} operator service`
        : "operator service");

    await Promise.all([
      createUserNotification({
        userId: bk.farmer,
        title: "Booking Request Expired",
        message: `Your booking ${bk.bookingNumber || bk._id} for ${itemName} expired automatically because no response was received within ${expiryHours} hours. You can submit another booking.`,
        type: "booking",
        relatedBooking: bk._id,
      }),
      ...(providerId
        ? [
            createUserNotification({
              userId: providerId,
              title: "Pending Booking Expired",
              message: `Booking request ${bk.bookingNumber || bk._id} for ${itemName} expired after ${expiryHours} hours without response.`,
              type: "booking",
              relatedBooking: bk._id,
            }),
          ]
        : []),
    ]);
  }

  return expiredCount;
}
