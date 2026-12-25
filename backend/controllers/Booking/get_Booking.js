import mongoose from "mongoose";
import Booking from "../../models/Booking.js";
import Operator from "../../models/Operator.js";
import Payment from "../../models/Payment.js";
import Review from "../../models/Review.js";
import { expireStalePendingBookings } from "../../utils/bookingExpiryHelper.js";

async function attachBookingMeta(bookings) {
  if (!bookings || bookings.length === 0) return [];
  const bookingIds = bookings.map((b) => b._id);

  const [payments, reviews] = await Promise.all([
    Payment.find({ booking: { $in: bookingIds } }).sort({ createdAt: -1 }).lean(),
    Review.find({ booking: { $in: bookingIds } })
      .select("booking rating comment createdAt")
      .lean(),
  ]);

  const latestByBooking = new Map();
  const ownerPayByBooking = new Map();
  const operatorPayByBooking = new Map();

  for (const p of payments) {
    const key = String(p.booking);
    if (!latestByBooking.has(key)) {
      latestByBooking.set(key, p);
    }
    const role = p.recipientRole || "owner";
    if (role === "operator" && !operatorPayByBooking.has(key)) {
      operatorPayByBooking.set(key, p);
    } else if (role === "owner" && !ownerPayByBooking.has(key)) {
      ownerPayByBooking.set(key, p);
    }
  }

  const reviewByBooking = new Map(reviews.map((r) => [String(r.booking), r]));

  return bookings.map((b) => {
    const plain = typeof b.toObject === "function" ? b.toObject() : { ...b };
    const key = String(plain._id);
    return {
      ...plain,
      latestPayment: latestByBooking.get(key) || null,
      ownerPayment: ownerPayByBooking.get(key) || null,
      operatorPayment: operatorPayByBooking.get(key) || null,
      myReview: reviewByBooking.get(key) || null,
    };
  });
}

export const getMyBookings = async (req, res) => {
  try {
    await expireStalePendingBookings().catch(() => {});

    const userId = req.user._id;
    const operatorProfile = await Operator.findOne({ user: userId }).select("_id");

    const filter = {
      $or: [
        { farmer: userId },
        { owner: userId },
        ...(operatorProfile ? [{ operator: operatorProfile._id }] : []),
      ],
    };

    if (req.query.status && req.query.status !== "all") {
      filter.status = req.query.status;
    }

    const rawBookings = await Booking.find(filter)
      .populate("equipment", "equipmentCode name category location images pricePerDay pricePerHour pricePerAcre")
      .populate("farmer", "userCode name phone whatsappNumber email address tehsil district province cnicNumber farmDetails kycStatus")
      .populate("owner", "userCode name phone whatsappNumber email address tehsil district province ownerBusinessDetails kycStatus")
      .populate({
        path: "operator",
        select: "operatorCode serviceArea experienceYears machineryServices",
        populate: {
          path: "user",
          select: "userCode name phone whatsappNumber email address tehsil district province",
        },
      })
      .sort({ createdAt: -1 });

    const bookings = await attachBookingMeta(rawBookings);

    return res.status(200).json({ bookings });
  } catch (error) {
    console.error("Get my bookings error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const getBookingById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: "Booking not found" });
    }

    await expireStalePendingBookings().catch(() => {});

    const bookingDoc = await Booking.findById(req.params.id)
      .populate("equipment")
      .populate("farmer", "userCode name phone whatsappNumber email address tehsil district province cnicNumber farmDetails kycStatus")
      .populate("owner", "userCode name phone whatsappNumber email address tehsil district province ownerBusinessDetails kycStatus")
      .populate({
        path: "operator",
        select: "operatorCode serviceArea experienceYears machineryServices",
        populate: {
          path: "user",
          select: "userCode name phone whatsappNumber email address tehsil district province",
        },
      })
      .populate("statusHistory.changedBy", "name role");

    if (!bookingDoc) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const userId = String(req.user._id);
    const isParticipant =
      String(bookingDoc.farmer?._id) === userId ||
      String(bookingDoc.owner?._id) === userId ||
      String(bookingDoc.operator?.user?._id) === userId ||
      req.user.role === "admin";

    if (!isParticipant) {
      return res.status(403).json({
        message: "You do not have permission to view this booking",
      });
    }

    const [booking] = await attachBookingMeta([bookingDoc]);

    return res.status(200).json({ booking });
  } catch (error) {
    console.error("Get booking details error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
