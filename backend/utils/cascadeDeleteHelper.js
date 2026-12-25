import mongoose from "mongoose";
import User from "../models/User.js";
import Equipment from "../models/Equipment.js";
import Operator from "../models/Operator.js";
import Booking from "../models/Booking.js";
import Availability from "../models/Availability.js";
import MaintenanceRecord from "../models/MaintenanceRecord.js";
import Payment from "../models/Payment.js";
import Review from "../models/Review.js";
import Dispute from "../models/Dispute.js";
import Notification from "../models/Notification.js";

/**
 * Executes a multi-document ACID transaction using MongoDB sessions.
 */
export async function runInTransaction(workFn) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

export async function deleteEquipmentCascade({ equipmentIds = [], session }) {
  if (!equipmentIds.length) {
    return { deletedEquipmentCount: 0, deletedBookingsCount: 0 };
  }

  const relatedBookings = await Booking.find({
    equipment: { $in: equipmentIds },
  })
    .select("_id")
    .session(session);
  const bookingIds = relatedBookings.map((b) => b._id);

  if (bookingIds.length > 0) {
    await Payment.deleteMany({ booking: { $in: bookingIds } }, { session });
    await Review.deleteMany({ booking: { $in: bookingIds } }, { session });
    await Dispute.deleteMany({ booking: { $in: bookingIds } }, { session });
    await Notification.deleteMany(
      { relatedBooking: { $in: bookingIds } },
      { session },
    );
    await Booking.deleteMany({ _id: { $in: bookingIds } }, { session });
  }

  await Availability.deleteMany({ equipment: { $in: equipmentIds } }, { session });
  await MaintenanceRecord.deleteMany(
    { equipment: { $in: equipmentIds } },
    { session },
  );
  await Review.deleteMany({ equipment: { $in: equipmentIds } }, { session });
  await User.updateMany(
    { favorites: { $in: equipmentIds } },
    { $pull: { favorites: { $in: equipmentIds } } },
    { session },
  );
  const eqRes = await Equipment.deleteMany(
    { _id: { $in: equipmentIds } },
    { session },
  );

  return {
    deletedEquipmentCount: eqRes.deletedCount || 0,
    deletedBookingsCount: bookingIds.length,
  };
}

export async function deleteOperatorCascade({ operatorIds = [], session }) {
  if (!operatorIds.length) {
    return { deletedOperatorsCount: 0, deletedBookingsCount: 0 };
  }

  const relatedBookings = await Booking.find({
    operator: { $in: operatorIds },
  })
    .select("_id")
    .session(session);
  const bookingIds = relatedBookings.map((b) => b._id);

  if (bookingIds.length > 0) {
    await Payment.deleteMany({ booking: { $in: bookingIds } }, { session });
    await Review.deleteMany({ booking: { $in: bookingIds } }, { session });
    await Dispute.deleteMany({ booking: { $in: bookingIds } }, { session });
    await Notification.deleteMany(
      { relatedBooking: { $in: bookingIds } },
      { session },
    );
    await Booking.deleteMany({ _id: { $in: bookingIds } }, { session });
  }

  const opRes = await Operator.deleteMany(
    { _id: { $in: operatorIds } },
    { session },
  );

  return {
    deletedOperatorsCount: opRes.deletedCount || 0,
    deletedBookingsCount: bookingIds.length,
  };
}

export async function deleteUserCascade({ userId, session }) {
  const ownedEquipment = await Equipment.find({ owner: userId })
    .select("_id")
    .session(session);
  const ownedIds = ownedEquipment.map((e) => e._id);

  const operatorDocs = await Operator.find({ user: userId })
    .select("_id")
    .session(session);
  const operatorIds = operatorDocs.map((o) => o._id);

  const eqStats = await deleteEquipmentCascade({
    equipmentIds: ownedIds,
    session,
  });
  const opStats = await deleteOperatorCascade({
    operatorIds,
    session,
  });

  const userBookings = await Booking.find({
    $or: [{ farmer: userId }, { owner: userId }],
  })
    .select("_id")
    .session(session);
  const remainingBookingIds = userBookings.map((b) => b._id);

  await Payment.deleteMany(
    {
      $or: [
        { payer: userId },
        { payee: userId },
        ...(remainingBookingIds.length > 0
          ? [{ booking: { $in: remainingBookingIds } }]
          : []),
      ],
    },
    { session },
  );
  await Review.deleteMany(
    {
      $or: [
        { reviewer: userId },
        { reviewee: userId },
        ...(remainingBookingIds.length > 0
          ? [{ booking: { $in: remainingBookingIds } }]
          : []),
      ],
    },
    { session },
  );
  await Dispute.deleteMany(
    {
      $or: [
        { raisedBy: userId },
        ...(remainingBookingIds.length > 0
          ? [{ booking: { $in: remainingBookingIds } }]
          : []),
      ],
    },
    { session },
  );
  await Notification.deleteMany(
    {
      $or: [
        { user: userId },
        ...(remainingBookingIds.length > 0
          ? [{ relatedBooking: { $in: remainingBookingIds } }]
          : []),
      ],
    },
    { session },
  );

  if (remainingBookingIds.length > 0) {
    await Booking.deleteMany(
      { _id: { $in: remainingBookingIds } },
      { session },
    );
  }

  await User.deleteOne({ _id: userId }, { session });

  return {
    deletedEquipmentCount: eqStats.deletedEquipmentCount,
    deletedOperatorsCount: opStats.deletedOperatorsCount,
    deletedBookingsCount:
      eqStats.deletedBookingsCount +
      opStats.deletedBookingsCount +
      remainingBookingIds.length,
  };
}
