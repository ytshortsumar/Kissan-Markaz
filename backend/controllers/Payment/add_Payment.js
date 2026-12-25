import mongoose from "mongoose";
import Payment from "../../models/Payment.js";
import Booking from "../../models/Booking.js";
import { acquireLock, releaseLock } from "../../utils/lockHelper.js";
import { createUserNotification } from "../../utils/notifyHelper.js";

export const addPayment = async (req, res) => {
  const bookingId = req.body.booking;
  const method = req.body.method || "cash";
  const transactionId = req.body.transactionId?.trim();
  const proofImage = req.body.proofImage?.trim();
  const senderAccountTitle = req.body.senderAccountTitle?.trim();
  const senderPhoneOrAccount = req.body.senderPhoneOrAccount?.trim();
  const notes = req.body.notes?.trim();

  if (!bookingId) {
    return res.status(400).json({ message: "Booking is required" });
  }

  if (!["cash", "jazzcash", "easypaisa", "bank_transfer"].includes(method)) {
    return res.status(400).json({ message: "Invalid payment method" });
  }

  if (method !== "cash" && (!transactionId || !proofImage)) {
    return res.status(400).json({
      message:
        "Transaction ID (TID) and receipt screenshot are required for JazzCash, EasyPaisa, and Bank Transfer",
    });
  }

  const lockKey = `payment:booking:${bookingId}`;
  const lockToken = await acquireLock(lockKey, 20_000);
  if (!lockToken) {
    return res.status(429).json({
      message: "Payment for this booking is already processing. Please wait.",
    });
  }

  try {
    const booking = await Booking.findById(bookingId).populate("operator", "user");
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const providerUserId = booking.owner || booking.operator?.user;

    if (String(booking.farmer) !== String(req.user._id)) {
      return res.status(403).json({
        message: "Only the farmer for this booking can submit payment proof",
      });
    }

    if (booking.paymentStatus === "paid") {
      return res.status(409).json({
        message: "This booking is already verified as paid",
      });
    }

    if (["rejected", "cancelled"].includes(booking.status)) {
      return res.status(400).json({
        message: "Cannot submit payment for a rejected or cancelled booking",
      });
    }

    const existingActive = await Payment.findOne({
      booking: booking._id,
      status: { $in: ["pending", "completed"] },
    }).select("status");

    if (existingActive) {
      return res.status(409).json({
        message:
          existingActive.status === "completed"
            ? "Payment has already been confirmed for this booking"
            : "A payment proof is already awaiting owner verification for this booking",
      });
    }

    const paymentCreated = await Payment.create({
      booking: booking._id,
      payer: req.user._id,
      payee: providerUserId,
      amount: booking.totalPrice,
      currency: "PKR",
      method,
      transactionId:
        transactionId || `CASH-${Date.now().toString().slice(-8)}`,
      proofImage,
      senderAccountTitle,
      senderPhoneOrAccount,
      notes,
      status: "pending",
      paidAt: new Date(),
    });

    booking.paymentStatus = "pending";
    await booking.save();

    if (providerUserId) {
      await createUserNotification({
        userId: providerUserId,
        title: "Payment Proof Submitted",
        message: `Farmer submitted ${method.toUpperCase()} payment proof (PKR ${booking.totalPrice}, Ref: ${paymentCreated.transactionId}) for booking ${
          booking.bookingNumber || booking._id
        }. Please verify and confirm.`,
        type: "payment",
        relatedBooking: booking._id,
      });
    }

    return res.status(201).json({
      message: "Payment proof submitted and awaiting owner verification.",
      payment: paymentCreated,
    });
  } catch (error) {
    console.error("Add payment error:", error);

    return res.status(error.name === "ValidationError" ? 400 : 500).json({
      message:
        error.name === "ValidationError"
          ? error.message
          : "Something Went Wrong, Please Contact Support",
    });
  } finally {
    await releaseLock(lockKey, lockToken);
  }
};

export const verifyPayment = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: "Payment record not found" });
    }

    const decision = req.body.decision;
    const note = req.body.note?.trim() || "";

    if (!["completed", "failed"].includes(decision)) {
      return res.status(400).json({
        message: "Decision must be completed or failed",
      });
    }

    if (decision === "failed" && !note) {
      return res.status(400).json({
        message: "Please write a reason when rejecting a payment proof",
      });
    }

    const payment = await Payment.findById(req.params.id);
    if (!payment) {
      return res.status(404).json({ message: "Payment record not found" });
    }

    const booking = await Booking.findById(payment.booking).populate(
      "operator",
      "user",
    );
    if (!booking) {
      return res.status(404).json({ message: "Related booking not found" });
    }

    const providerUserId = booking.owner || booking.operator?.user;
    const isProvider =
      Boolean(providerUserId) && String(providerUserId) === String(req.user._id);
    const isAdmin = req.user.role === "admin";
    if (!isProvider && !isAdmin) {
      return res.status(403).json({
        message: "Only the equipment owner, booked operator, or admin can verify payments",
      });
    }

    if (payment.status === "completed") {
      return res.status(409).json({
        message: "Payment is already verified",
      });
    }

    payment.status = decision;
    payment.verifiedBy = req.user._id;
    payment.verifiedAt = new Date();
    payment.verificationNote =
      note || (decision === "completed" ? "Payment verified by owner" : "");
    await payment.save();

    booking.paymentStatus = decision === "completed" ? "paid" : "unpaid";
    await booking.save();

    await createUserNotification({
      userId: booking.farmer,
      title:
        decision === "completed"
          ? "Payment Confirmed"
          : "Payment Proof Rejected",
      message:
        decision === "completed"
          ? `Your payment (Ref: ${payment.transactionId}) for booking ${
              booking.bookingNumber || booking._id
            } has been confirmed.`
          : `Your payment proof for booking ${
              booking.bookingNumber || booking._id
            } was rejected: ${note}. You can re-submit a valid receipt.`,
      type: "payment",
      relatedBooking: booking._id,
    });

    return res.status(200).json({
      message:
        decision === "completed"
          ? "Payment confirmed and booking marked as paid."
          : "Payment proof rejected. Farmer can re-submit.",
      payment,
    });
  } catch (error) {
    console.error("Verify payment error:", error);
    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const getMyPayments = async (req, res) => {
  try {
    const payments = await Payment.find({
      $or: [{ payer: req.user._id }, { payee: req.user._id }],
    })
      .populate("booking", "bookingNumber status totalPrice startDate endDate")
      .populate("payer", "name userCode")
      .populate("payee", "name userCode")
      .sort({ createdAt: -1 });

    return res.status(200).json({ payments });
  } catch (error) {
    console.error("Get payments error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
