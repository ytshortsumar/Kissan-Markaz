import mongoose from "mongoose";
import Booking from "../../models/Booking.js";
import Operator from "../../models/Operator.js";
import {
  hasEquipmentConflict,
  hasOperatorConflict,
} from "../../utils/bookingHelper.js";
import { acquireLock, releaseLock } from "../../utils/lockHelper.js";
import { createUserNotification } from "../../utils/notifyHelper.js";

const ALLOWED_TRANSITIONS = {
  pending: ["accepted", "rejected", "cancelled"],
  accepted: ["in_progress", "cancelled"],
  in_progress: ["completed"],
};

export const updateBookingStatus = async (req, res) => {
  let lockKey = null;
  let lockToken = null;

  try {
    const bookingId = req.params.id;
    const nextStatus = req.body.status;
    const reason = req.body.reason?.trim() || "";

    if (!nextStatus) {
      return res.status(400).json({ message: "Target status is required" });
    }

    const booking = await Booking.findById(bookingId)
      .populate("equipment", "name")
      .populate("operator", "user operatorCode");

    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const userId = String(req.user._id);
    const isOwner = Boolean(booking.owner) && String(booking.owner) === userId;
    const isFarmer = String(booking.farmer) === userId;
    const operatorProfile = await Operator.findOne({ user: req.user._id }).select(
      "_id",
    );
    const isAssignedOperator =
      Boolean(operatorProfile) &&
      Boolean(booking.operator) &&
      String(booking.operator._id || booking.operator) === String(operatorProfile._id);
    const isProvider =
      isOwner || (booking.bookingType === "operator" && isAssignedOperator);
    const isAdmin = req.user.role === "admin";

    if (!isProvider && !isFarmer && !isAssignedOperator && !isAdmin) {
      return res.status(403).json({
        message: "You do not have permission to update this booking",
      });
    }

    const validNext = ALLOWED_TRANSITIONS[booking.status] || [];
    if (!validNext.includes(nextStatus)) {
      return res.status(400).json({
        message: `Cannot change booking from ${booking.status} to ${nextStatus}`,
      });
    }

    if (["accepted", "rejected"].includes(nextStatus) && !isProvider && !isAdmin) {
      return res.status(403).json({
        message: "Only the equipment owner or booked operator can accept or reject requests",
      });
    }

    if (
      nextStatus === "in_progress" &&
      !isProvider &&
      !isAssignedOperator &&
      !isAdmin
    ) {
      return res.status(403).json({
        message: "Only the owner or assigned operator can start the rental",
      });
    }

    if (nextStatus === "cancelled" && !isFarmer && !isProvider && !isAdmin) {
      return res.status(403).json({
        message: "Only the farmer, owner, or booked operator can cancel this booking",
      });
    }

    if (nextStatus === "accepted") {
      if (booking.equipment) {
        lockKey = `booking:accept:${booking.equipment._id}`;
        lockToken = await acquireLock(lockKey, 20_000);
        if (!lockToken) {
          return res.status(409).json({
            message:
              "Another confirmation for this machine is currently in progress. Please try again.",
          });
        }

        const conflict = await hasEquipmentConflict(
          booking.equipment._id,
          booking.startDate,
          booking.endDate,
          booking._id,
        );

        if (conflict) {
          return res.status(409).json({
            message:
              "Cannot accept: another confirmed booking or blocked period overlaps these dates",
          });
        }
      } else if (booking.operator) {
        lockKey = `booking:accept:op:${booking.operator._id}`;
        lockToken = await acquireLock(lockKey, 20_000);
        if (!lockToken) {
          return res.status(409).json({
            message:
              "Another confirmation for this operator is currently in progress. Please try again.",
          });
        }

        const opConflict = await hasOperatorConflict(
          booking.operator._id,
          booking.startDate,
          booking.endDate,
          booking._id,
        );
        if (opConflict) {
          return res.status(409).json({
            message:
              "Cannot accept: this operator already has another confirmed booking on these dates",
          });
        }
      }
    }

    const previousStatus = booking.status;
    const updatePayload = {
      status: nextStatus,
      ...(nextStatus === "cancelled" ? { cancellationReason: reason } : {}),
      ...(nextStatus === "completed" ? { completedAt: new Date() } : {}),
      $push: {
        statusHistory: {
          status: nextStatus,
          changedBy: req.user._id,
          reason: reason || `Status updated to ${nextStatus}`,
        },
      },
    };

    const updatedBooking = await Booking.findOneAndUpdate(
      { _id: booking._id, status: previousStatus },
      updatePayload,
      { returnDocument: "after" },
    );

    if (!updatedBooking) {
      return res.status(409).json({
        message: "Booking status changed concurrently. Please refresh and try again.",
      });
    }

    const notifyUserId =
      isProvider || isAssignedOperator
        ? booking.farmer
        : booking.owner || booking.operator?.user;
    const itemLabel =
      booking.equipment?.name ||
      (booking.requestedMachineryType
        ? `${booking.requestedMachineryType} operator service`
        : "operator service");
    if (notifyUserId) {
      await createUserNotification({
        userId: notifyUserId,
        title: `Booking ${nextStatus.replace("_", " ")}`,
        message: `Booking ${booking.bookingNumber || booking._id} for ${itemLabel} is now ${nextStatus.replace("_", " ")}.`,
        type: "booking",
        relatedBooking: booking._id,
      });
    }

    return res.status(200).json({
      message: `Booking ${nextStatus} successfully`,
      booking: updatedBooking,
    });
  } catch (error) {
    console.error("Update booking status error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  } finally {
    await releaseLock(lockKey, lockToken);
  }
};

export const assignBookingOperator = async (req, res) => {
  try {
    const bookingId = req.params.id;
    const operatorId = req.body.operatorId;

    if (!mongoose.isValidObjectId(bookingId)) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const booking = await Booking.findById(bookingId).populate("equipment", "name");
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const isOwner = String(booking.owner) === String(req.user._id);
    const isAdmin = req.user.role === "admin";
    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        message: "Only the equipment owner or admin can assign an operator",
      });
    }

    if (!["pending", "accepted"].includes(booking.status)) {
      return res.status(400).json({
        message: "Operators can only be assigned on pending or accepted bookings",
      });
    }

    if (!operatorId) {
      booking.operator = undefined;
      booking.statusHistory.push({
        status: booking.status,
        changedBy: req.user._id,
        reason: "Operator unassigned by owner",
      });
      await booking.save();
      return res.status(200).json({ message: "Operator unassigned", booking });
    }

    if (!mongoose.isValidObjectId(operatorId)) {
      return res.status(400).json({ message: "Invalid operator selection" });
    }

    const operatorDoc = await Operator.findById(operatorId).populate(
      "user",
      "name userCode",
    );
    if (!operatorDoc || operatorDoc.verificationStatus !== "approved") {
      return res.status(400).json({
        message: "Selected operator is not verified by Admin yet",
      });
    }

    booking.operator = operatorDoc._id;
    booking.operatorIncluded = true;
    booking.statusHistory.push({
      status: booking.status,
      changedBy: req.user._id,
      reason: `Verified operator assigned: ${operatorDoc.user?.name || operatorDoc.operatorCode}`,
    });
    await booking.save();

    await Promise.all([
      createUserNotification({
        userId: booking.farmer,
        title: "Verified Operator Assigned",
        message: `Operator ${operatorDoc.user?.name || ""} (${operatorDoc.operatorCode || ""}) was assigned to your booking ${booking.bookingNumber || booking._id}.`,
        type: "booking",
        relatedBooking: booking._id,
      }),
      createUserNotification({
        userId: operatorDoc.user?._id,
        title: "New Machine Job Assigned",
        message: `You were assigned to operate ${booking.equipment?.name || "equipment"} for booking ${booking.bookingNumber || booking._id} at ${booking.fieldLocation}.`,
        type: "booking",
        relatedBooking: booking._id,
      }),
    ]);

    return res.status(200).json({
      message: `Operator ${operatorDoc.user?.name || ""} assigned to booking.`,
      booking,
    });
  } catch (error) {
    console.error("Assign booking operator error:", error);
    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const addBookingEvidence = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const operatorProfile = await Operator.findOne({ user: req.user._id }).select(
      "_id",
    );
    const isAssignedOperator =
      Boolean(operatorProfile) &&
      Boolean(booking.operator) &&
      String(booking.operator) === String(operatorProfile._id);

    const userId = String(req.user._id);
    const isParticipant =
      String(booking.farmer) === userId ||
      (Boolean(booking.owner) && String(booking.owner) === userId) ||
      isAssignedOperator ||
      req.user.role === "admin";

    if (!isParticipant) {
      return res.status(403).json({
        message: "Only booking participants can upload condition photos",
      });
    }

    const stage = req.body.stage === "after" ? "afterPhotos" : "beforePhotos";
    const photos = Array.isArray(req.body.photos)
      ? req.body.photos.filter(Boolean)
      : [];

    if (photos.length === 0) {
      return res.status(400).json({ message: "Please upload at least one photo" });
    }

    booking[stage] = [...(booking[stage] || []), ...photos].slice(0, 8);
    await booking.save();

    return res.status(200).json({
      message: `${req.body.stage === "after" ? "After-work" : "Before-work"} condition photos saved`,
      booking,
    });
  } catch (error) {
    console.error("Add booking evidence error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
