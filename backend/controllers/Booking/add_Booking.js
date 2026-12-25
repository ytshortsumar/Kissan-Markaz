import Booking from "../../models/Booking.js";
import Equipment from "../../models/Equipment.js";
import Operator from "../../models/Operator.js";
import { createUserNotification } from "../../utils/notifyHelper.js";
import { acquireLock, releaseLock } from "../../utils/lockHelper.js";
import { validateDgKhanDivision } from "../../utils/regionHelper.js";
import {
  hasEquipmentConflict,
  calculatePriceBreakdown,
} from "../../utils/bookingHelper.js";

const BOOKING_COOLDOWN_MS = 60 * 1000;
const MAX_BOOKING_DAYS = 90;

export const quoteBooking = async (req, res) => {
  try {
    const equipmentId = req.body.equipment;
    const operatorId = req.body.operator || null;
    const startDate = req.body.startDate;
    const endDate = req.body.endDate;
    const rentalUnit = req.body.rentalUnit || "day";
    const quantity = req.body.quantity;
    const acres = req.body.acres;

    if (!equipmentId || !startDate || !endDate) {
      return res.status(400).json({
        message: "Equipment, start date, and end date are required",
      });
    }

    const parsedStartDate = new Date(startDate);
    const parsedEndDate = new Date(endDate);

    if (
      Number.isNaN(parsedStartDate.getTime()) ||
      Number.isNaN(parsedEndDate.getTime()) ||
      parsedEndDate <= parsedStartDate
    ) {
      return res.status(400).json({
        message: "Please provide a valid date range",
      });
    }

    const equipmentDoc = await Equipment.findById(equipmentId);
    if (!equipmentDoc) {
      return res.status(404).json({ message: "Equipment not found" });
    }

    const operatorDoc = operatorId ? await Operator.findById(operatorId) : null;
    const conflict = await hasEquipmentConflict(
      equipmentDoc._id,
      parsedStartDate,
      parsedEndDate,
    );

    const { unitCount, priceBreakdown } = calculatePriceBreakdown({
      equipment: equipmentDoc,
      operator: operatorDoc,
      startDate: parsedStartDate,
      endDate: parsedEndDate,
      rentalUnit,
      quantity,
      acres,
    });

    return res.status(200).json({
      available: !conflict,
      unitCount,
      rentalUnit,
      priceBreakdown,
    });
  } catch (error) {
    console.error("Quote booking error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const addBooking = async (req, res) => {
  const lockKey = `booking:user:${req.user._id}`;
  const lockToken = await acquireLock(lockKey, 20_000);

  if (!lockToken) {
    return res.status(429).json({
      message: "Your previous booking request is still processing. Please wait.",
    });
  }

  try {
    if (req.user.role !== "farmer") {
      return res.status(403).json({
        message: "Only farmer accounts can request equipment bookings",
      });
    }

    const farmer = req.user._id;
    const equipmentId = req.body.equipment;
    const operatorId = req.body.operator || undefined;
    const startDate = req.body.startDate;
    const endDate = req.body.endDate;
    const rentalUnit = req.body.rentalUnit || "day";
    const quantity = req.body.quantity;
    const acres = req.body.acres ? Number(req.body.acres) : undefined;
    const fieldLocation = req.body.fieldLocation?.trim();

    if (!equipmentId || !startDate || !endDate || !fieldLocation) {
      return res.status(400).json({
        message:
          "Equipment, start date, end date, and field location are required",
      });
    }

    const regionCheck = validateDgKhanDivision({
      province: req.user?.province,
      district: req.user?.district,
      location: fieldLocation,
    });
    if (!regionCheck.valid) {
      return res.status(400).json({ message: regionCheck.message });
    }

    if (!["day", "hour", "acre"].includes(rentalUnit)) {
      return res.status(400).json({
        message: "Invalid billing unit",
      });
    }

    // 1. Enforce strict 1-minute cooldown between booking submissions per user
    const cooldownCutoff = new Date(Date.now() - BOOKING_COOLDOWN_MS);
    const recentBooking = await Booking.findOne({
      farmer,
      createdAt: { $gte: cooldownCutoff },
    })
      .sort({ createdAt: -1 })
      .select("createdAt");

    if (recentBooking) {
      const elapsedMs = Date.now() - recentBooking.createdAt.getTime();
      const remainingSeconds = Math.max(
        1,
        Math.ceil((BOOKING_COOLDOWN_MS - elapsedMs) / 1000),
      );
      return res.status(429).json({
        message: `Please wait ${remainingSeconds} seconds before submitting another booking request.`,
        retryAfterSeconds: remainingSeconds,
      });
    }

    const parsedStartDate = new Date(startDate);
    const parsedEndDate = new Date(endDate);
    const todayStart = new Date();
    todayStart.setUTCHours(0, 0, 0, 0);

    if (
      Number.isNaN(parsedStartDate.getTime()) ||
      Number.isNaN(parsedEndDate.getTime()) ||
      parsedEndDate <= parsedStartDate
    ) {
      return res.status(400).json({
        message: "Please provide a valid date range",
      });
    }

    if (parsedStartDate < todayStart) {
      return res.status(400).json({
        message: "Start date cannot be in the past",
      });
    }

    const rangeDays =
      (parsedEndDate.getTime() - parsedStartDate.getTime()) /
      (1000 * 60 * 60 * 24);
    if (rangeDays > MAX_BOOKING_DAYS) {
      return res.status(400).json({
        message: `Booking duration cannot exceed ${MAX_BOOKING_DAYS} days`,
      });
    }

    const equipmentDoc = await Equipment.findById(equipmentId);
    if (!equipmentDoc) {
      return res.status(404).json({ message: "Equipment not found" });
    }

    if (
      equipmentDoc.verificationStatus !== "approved" ||
      equipmentDoc.status === "inactive" ||
      equipmentDoc.status === "maintenance"
    ) {
      return res.status(400).json({
        message: "This equipment is currently not available for booking",
      });
    }

    if (String(equipmentDoc.owner) === String(farmer)) {
      return res.status(400).json({
        message: "You cannot book your own equipment",
      });
    }

    // 2. Prevent duplicate pending booking by same farmer for same machine & overlapping dates
    const duplicatePending = await Booking.findOne({
      farmer,
      equipment: equipmentDoc._id,
      status: "pending",
      startDate: { $lt: parsedEndDate },
      endDate: { $gt: parsedStartDate },
    }).select("bookingNumber");

    if (duplicatePending) {
      return res.status(409).json({
        message: `You already have a pending booking request (${duplicatePending.bookingNumber}) for this machine on these dates.`,
      });
    }

    // 3. Prevent booking over confirmed bookings or owner-blocked dates
    const conflict = await hasEquipmentConflict(
      equipmentDoc._id,
      parsedStartDate,
      parsedEndDate,
    );

    if (conflict) {
      return res.status(409).json({
        message:
          "Selected dates overlap with an existing confirmed booking or blocked period",
      });
    }

    const operatorDoc = operatorId ? await Operator.findById(operatorId) : null;
    if (operatorId && (!operatorDoc || operatorDoc.verificationStatus !== "approved")) {
      return res.status(404).json({
        message: "Selected operator is not available or not verified",
      });
    }

    const { unitCount, priceBreakdown } = calculatePriceBreakdown({
      equipment: equipmentDoc,
      operator: operatorDoc,
      startDate: parsedStartDate,
      endDate: parsedEndDate,
      rentalUnit,
      quantity,
      acres,
    });

    const bookingNumber = `KM-${Date.now().toString().slice(-6)}-${Math.floor(
      100 + Math.random() * 900,
    )}`;

    const bookingCreated = await Booking.create({
      bookingNumber,
      farmer,
      owner: equipmentDoc.owner,
      equipment: equipmentDoc._id,
      operator: operatorDoc ? operatorDoc._id : undefined,
      startDate: parsedStartDate,
      endDate: parsedEndDate,
      rentalUnit,
      quantity: unitCount,
      acres,
      fieldLocation,
      operatorIncluded: Boolean(equipmentDoc.operatorIncluded || operatorDoc),
      fuelIncluded: Boolean(equipmentDoc.fuelIncluded),
      priceBreakdown,
      totalPrice: priceBreakdown.total,
      statusHistory: [
        {
          status: "pending",
          changedBy: farmer,
          reason: "Booking requested",
        },
      ],
    });

    await createUserNotification({
      userId: equipmentDoc.owner,
      title: "New Booking Request",
      message: `Booking ${bookingNumber} requested for ${equipmentDoc.name} at ${fieldLocation}.`,
      type: "booking",
      relatedBooking: bookingCreated._id,
    });

    return res.status(201).json({
      message: "Booking Created Successfully",
      booking: bookingCreated,
    });
  } catch (error) {
    console.error("Add booking error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  } finally {
    await releaseLock(lockKey, lockToken);
  }
};
