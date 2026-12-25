import mongoose from "mongoose";
import Payment from "../../models/Payment.js";
import Booking from "../../models/Booking.js";
import { acquireLock, releaseLock } from "../../utils/lockHelper.js";
import { createUserNotification } from "../../utils/notifyHelper.js";

function computeOverallBookingPaymentStatus(booking) {
  const ownerRequired =
    Boolean(booking.owner) &&
    (booking.priceBreakdown?.ownerPayable ??
      (booking.bookingType !== "operator" ? booking.totalPrice : 0)) > 0;
  const operatorRequired =
    Boolean(booking.operator) &&
    (booking.priceBreakdown?.operatorPayable ??
      (booking.bookingType === "operator" ? booking.totalPrice : 0)) > 0;

  const statuses = [];
  if (ownerRequired) statuses.push(booking.ownerPaymentStatus || "unpaid");
  if (operatorRequired) statuses.push(booking.operatorPaymentStatus || "unpaid");

  if (statuses.length === 0) return "unpaid";
  if (statuses.every((s) => s === "paid")) return "paid";
  if (statuses.some((s) => s === "pending" || s === "paid")) return "pending";
  return "unpaid";
}

export const addPayment = async (req, res) => {
  const bookingId = req.body.booking;
  const requestedRole = req.body.recipientRole;
  const method = req.body.method || "cash";
  const transactionId = req.body.transactionId?.trim();
  const proofImage = req.body.proofImage?.trim();
  const senderAccountTitle = req.body.senderAccountTitle?.trim();
  const senderPhoneOrAccount = req.body.senderPhoneOrAccount?.trim();
  const notes = req.body.notes?.trim();

  if (!bookingId) {
    return res.status(400).json({ message: "Booking is required" });
  }

  if (requestedRole && !["owner", "operator"].includes(requestedRole)) {
    return res.status(400).json({ message: "Invalid payment recipient role" });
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

  const lockKey = `payment:booking:${bookingId}:${requestedRole || "auto"}`;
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

    if (String(booking.farmer) !== String(req.user._id)) {
      return res.status(403).json({
        message: "Only the farmer for this booking can submit payment proof",
      });
    }

    if (["rejected", "cancelled", "expired"].includes(booking.status)) {
      return res.status(400).json({
        message: "Cannot submit payment for a closed or cancelled booking",
      });
    }

    const recipientRole =
      requestedRole || (booking.bookingType === "operator" ? "operator" : "owner");

    let payeeUserId = null;
    let amount = 0;

    if (recipientRole === "operator") {
      payeeUserId = booking.operator?.user;
      amount =
        booking.priceBreakdown?.operatorPayable ??
        (booking.bookingType === "operator" ? booking.totalPrice : 0);

      if (!payeeUserId || amount <= 0) {
        return res.status(400).json({
          message: "No separate operator payment is due for this booking",
        });
      }
      if (booking.operatorPaymentStatus === "paid") {
        return res.status(409).json({
          message: "Operator share is already verified as paid",
        });
      }
    } else {
      payeeUserId = booking.owner;
      amount =
        booking.priceBreakdown?.ownerPayable ??
        (booking.bookingType !== "operator" ? booking.totalPrice : 0);

      if (!payeeUserId || amount <= 0) {
        return res.status(400).json({
          message: "No machine owner payment is due for this booking",
        });
      }
      if (booking.ownerPaymentStatus === "paid") {
        return res.status(409).json({
          message: "Machine owner share is already verified as paid",
        });
      }
    }

    const existingActive = await Payment.findOne({
      booking: booking._id,
      status: { $in: ["pending", "completed"] },
      ...(recipientRole === "operator"
        ? { recipientRole: "operator" }
        : { $or: [{ recipientRole: "owner" }, { recipientRole: { $exists: false } }] }),
    }).select("status");

    if (existingActive) {
      return res.status(409).json({
        message:
          existingActive.status === "completed"
            ? `Payment for ${recipientRole} has already been confirmed`
            : `A payment proof is already awaiting ${recipientRole} verification`,
      });
    }

    const paymentCreated = await Payment.create({
      booking: booking._id,
      payer: req.user._id,
      payee: payeeUserId,
      recipientRole,
      amount,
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

    if (recipientRole === "operator") {
      booking.operatorPaymentStatus = "pending";
    } else {
      booking.ownerPaymentStatus = "pending";
    }
    booking.paymentStatus = computeOverallBookingPaymentStatus(booking);
    await booking.save();

    await Promise.all([
      createUserNotification({
        userId: payeeUserId,
        title: `Payment Proof Submitted (${recipientRole === "operator" ? "Operator Share" : "Owner Share"})`,
        message: `Farmer submitted ${method.toUpperCase()} payment proof of PKR ${amount} (Ref: ${paymentCreated.transactionId}) for booking ${
          booking.bookingNumber || booking._id
        }. Please verify and confirm.`,
        type: "payment",
        relatedBooking: booking._id,
      }),
      createUserNotification({
        userId: req.user._id,
        title: "Payment Proof Received",
        message: `Your ${method.toUpperCase()} payment proof of PKR ${amount} (Ref: ${paymentCreated.transactionId}) for booking ${
          booking.bookingNumber || booking._id
        } has been submitted for confirmation.`,
        type: "payment",
        relatedBooking: booking._id,
      }),
    ]);

    return res.status(201).json({
      message: `Payment proof (PKR ${amount}) submitted to ${recipientRole === "operator" ? "Operator" : "Machine Owner"}.`,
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

    const role =
      payment.recipientRole ||
      (booking.bookingType === "operator" ? "operator" : "owner");
    const expectedVerifierId =
      role === "operator" ? booking.operator?.user : booking.owner;

    const isExpectedPayee =
      Boolean(expectedVerifierId) &&
      String(expectedVerifierId) === String(req.user._id);
    const isAdmin = req.user.role === "admin";

    if (!isExpectedPayee && !isAdmin) {
      return res.status(403).json({
        message: `Only the ${role === "operator" ? "booked operator" : "equipment owner"} or admin can verify this payment share`,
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
      note ||
      (decision === "completed"
        ? `Payment verified by ${role === "operator" ? "operator" : "owner"}`
        : "");
    await payment.save();

    if (role === "operator") {
      booking.operatorPaymentStatus =
        decision === "completed" ? "paid" : "unpaid";
    } else {
      booking.ownerPaymentStatus =
        decision === "completed" ? "paid" : "unpaid";
    }
    booking.paymentStatus = computeOverallBookingPaymentStatus(booking);
    await booking.save();

    const shareLabel = role === "operator" ? "Operator Share" : "Owner Share";
    await createUserNotification({
      userId: booking.farmer,
      title:
        decision === "completed"
          ? `${shareLabel} Payment Confirmed`
          : `${shareLabel} Payment Rejected`,
      message:
        decision === "completed"
          ? `Your ${shareLabel} payment (PKR ${payment.amount}, Ref: ${payment.transactionId}) for booking ${
              booking.bookingNumber || booking._id
            } has been confirmed.`
          : `Your ${shareLabel} payment proof for booking ${
              booking.bookingNumber || booking._id
            } was rejected: ${note}. You can re-submit a valid receipt.`,
      type: "payment",
      relatedBooking: booking._id,
    });

    return res.status(200).json({
      message:
        decision === "completed"
          ? `${shareLabel} payment confirmed.`
          : `${shareLabel} proof rejected. Farmer can re-submit.`,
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
      .populate("booking", "bookingNumber bookingType status totalPrice startDate endDate")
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
