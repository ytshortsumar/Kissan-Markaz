import Dispute from "../../models/Dispute.js";
import Booking from "../../models/Booking.js";
import Operator from "../../models/Operator.js";
import { createUserNotification } from "../../utils/notifyHelper.js";

export const addDispute = async (req, res) => {
  try {
    const bookingId = req.body.booking;
    const reason = req.body.reason?.trim() || "Service issue";
    const description = req.body.description?.trim();
    const evidenceImages = Array.isArray(req.body.evidenceImages)
      ? req.body.evidenceImages.filter(Boolean)
      : [];

    if (!bookingId || !description) {
      return res.status(400).json({
        message: "Booking and description are required",
      });
    }

    const booking = await Booking.findById(bookingId).populate(
      "operator",
      "user",
    );
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const userId = String(req.user._id);
    const isOperatorUser =
      Boolean(booking.operator?.user) &&
      String(booking.operator.user) === userId;
    const isParticipant =
      String(booking.farmer) === userId ||
      (Boolean(booking.owner) && String(booking.owner) === userId) ||
      isOperatorUser;

    if (!isParticipant) {
      return res.status(403).json({
        message: "Only booking participants can open a dispute",
      });
    }

    const disputeCreated = await Dispute.create({
      booking: booking._id,
      raisedBy: req.user._id,
      reason,
      description,
      evidenceImages,
    });

    if (["accepted", "in_progress", "completed"].includes(booking.status)) {
      booking.status = "disputed";
      booking.statusHistory.push({
        status: "disputed",
        changedBy: req.user._id,
        reason,
      });
      await booking.save();
    }

    const otherUser =
      String(booking.farmer) === userId
        ? booking.owner || booking.operator?.user
        : booking.farmer;
    if (otherUser) {
      await createUserNotification({
        userId: otherUser,
        title: "Dispute Opened",
        message: `A dispute was opened for booking ${
          booking.bookingNumber || booking._id
        }: ${reason}.`,
        type: "dispute",
        relatedBooking: booking._id,
      });
    }

    return res.status(201).json({
      message: "Dispute Submitted Successfully",
      dispute: disputeCreated,
    });
  } catch (error) {
    console.error("Add dispute error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const getMyDisputes = async (req, res) => {
  try {
    const opProfile = await Operator.findOne({ user: req.user._id }).select("_id");
    const userBookings = await Booking.find({
      $or: [
        { farmer: req.user._id },
        { owner: req.user._id },
        ...(opProfile ? [{ operator: opProfile._id }] : []),
      ],
    }).select("_id");

    const bookingIds = userBookings.map((b) => b._id);
    const disputes = await Dispute.find({
      $or: [{ raisedBy: req.user._id }, { booking: { $in: bookingIds } }],
    })
      .populate("booking", "bookingNumber status totalPrice")
      .populate("raisedBy", "name role")
      .sort({ createdAt: -1 });

    return res.status(200).json({ disputes });
  } catch (error) {
    console.error("Get my disputes error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
