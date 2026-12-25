import Booking from "../../models/Booking.js";
import Equipment from "../../models/Equipment.js";
import Operator from "../../models/Operator.js";
import {
  createUserNotification,
  notifyAllAdmins,
} from "../../utils/notifyHelper.js";
import { acquireLock, releaseLock } from "../../utils/lockHelper.js";
import { validateDgKhanDivision } from "../../utils/regionHelper.js";
import {
  hasEquipmentConflict,
  hasOperatorConflict,
  calculatePriceBreakdown,
} from "../../utils/bookingHelper.js";

const BOOKING_COOLDOWN_MS = 60 * 1000;
const MAX_BOOKING_DAYS = 90;

export const quoteBooking = async (req, res) => {
  try {
    const equipmentId = req.body.equipment;
    const operatorId = req.body.operator || null;
    const machineryType = req.body.machineryType?.trim().toLowerCase() || "";
    const startDate = req.body.startDate;
    const endDate = req.body.endDate;
    const rentalUnit = req.body.rentalUnit || "day";
    const quantity = req.body.quantity;
    const acres = req.body.acres;

    if ((!equipmentId && !operatorId) || !startDate || !endDate) {
      return res.status(400).json({
        message: "Equipment or operator, start date, and end date are required",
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

    let equipmentDoc = null;
    if (equipmentId) {
      equipmentDoc = await Equipment.findById(equipmentId);
      if (!equipmentDoc) {
        return res.status(404).json({ message: "Equipment not found" });
      }
    }

    const operatorDoc = operatorId ? await Operator.findById(operatorId) : null;
    if (!equipmentDoc && !operatorDoc) {
      return res.status(404).json({ message: "Operator not found" });
    }

    const conflict = equipmentDoc
      ? await hasEquipmentConflict(
          equipmentDoc._id,
          parsedStartDate,
          parsedEndDate,
        )
      : await hasOperatorConflict(
          operatorDoc._id,
          parsedStartDate,
          parsedEndDate,
        );

    const { unitCount, priceBreakdown } = calculatePriceBreakdown({
      equipment: equipmentDoc,
      operator: operatorDoc,
      machineryType,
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
        message: "Only farmer accounts can request equipment or operator bookings",
      });
    }

    const farmer = req.user._id;
    const equipmentId = req.body.equipment;
    const operatorId = req.body.operator || undefined;
    const operatorServiceId = req.body.operatorServiceId || undefined;
    const requestedMachineryType =
      req.body.machineryType?.trim().toLowerCase() || "";
    const startDate = req.body.startDate;
    const endDate = req.body.endDate;
    const rentalUnit = req.body.rentalUnit || "day";
    const quantity = req.body.quantity;
    const acres = req.body.acres ? Number(req.body.acres) : undefined;
    const fieldLocation = req.body.fieldLocation?.trim();

    const isOperatorOnly =
      req.body.bookingType === "operator" || (!equipmentId && Boolean(operatorId));

    if (
      (!equipmentId && !operatorId) ||
      !startDate ||
      !endDate ||
      !fieldLocation
    ) {
      return res.status(400).json({
        message:
          "Equipment or operator, start date, end date, and field location are required",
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

    const bookingNumber = `KM-${Date.now().toString().slice(-6)}-${Math.floor(
      100 + Math.random() * 900,
    )}`;

    if (isOperatorOnly) {
      const operatorDoc = await Operator.findById(operatorId).populate(
        "user",
        "name accountStatus",
      );
      if (
        !operatorDoc ||
        operatorDoc.verificationStatus !== "approved" ||
        operatorDoc.isAvailable === false ||
        operatorDoc.user?.accountStatus === "suspended"
      ) {
        return res.status(404).json({
          message: "Selected operator is currently not available or suspended",
        });
      }

      if (String(operatorDoc.user?._id) === String(farmer)) {
        return res.status(400).json({
          message: "You cannot book yourself as an operator",
        });
      }

      const duplicatePendingOp = await Booking.findOne({
        farmer,
        operator: operatorDoc._id,
        bookingType: "operator",
        status: "pending",
        startDate: { $lt: parsedEndDate },
        endDate: { $gt: parsedStartDate },
      }).select("bookingNumber");

      if (duplicatePendingOp) {
        return res.status(409).json({
          message: `You already have a pending operator request (${duplicatePendingOp.bookingNumber}) for these dates.`,
        });
      }

      const opConflict = await hasOperatorConflict(
        operatorDoc._id,
        parsedStartDate,
        parsedEndDate,
      );
      if (opConflict) {
        return res.status(409).json({
          message: "This operator is already booked on the selected dates",
        });
      }

      const services = Array.isArray(operatorDoc.machineryServices)
        ? operatorDoc.machineryServices
        : [];
      const matchedService =
        (operatorServiceId &&
          services.find((s) => String(s._id) === String(operatorServiceId))) ||
        (requestedMachineryType &&
          services.find(
            (s) =>
              s.machineryType === requestedMachineryType &&
              s.isActive !== false &&
              s.verificationStatus === "approved",
          )) ||
        services.find(
          (s) => s.isActive !== false && s.verificationStatus === "approved",
        ) ||
        null;

      const effectiveType =
        matchedService?.machineryType || requestedMachineryType || "tractor";

      const { unitCount, priceBreakdown } = calculatePriceBreakdown({
        equipment: null,
        operator: operatorDoc,
        machineryType: effectiveType,
        startDate: parsedStartDate,
        endDate: parsedEndDate,
        rentalUnit,
        quantity,
        acres,
      });

      const bookingCreated = await Booking.create({
        bookingNumber,
        bookingType: "operator",
        farmer,
        operator: operatorDoc._id,
        operatorServiceId: matchedService?._id,
        requestedMachineryType: effectiveType,
        requestedServiceCode: matchedService?.serviceCode,
        startDate: parsedStartDate,
        endDate: parsedEndDate,
        rentalUnit,
        quantity: unitCount,
        acres,
        fieldLocation,
        operatorIncluded: true,
        fuelIncluded: false,
        priceBreakdown,
        totalPrice: priceBreakdown.total,
        ownerPaymentStatus: "not_applicable",
        operatorPaymentStatus:
          priceBreakdown.operatorPayable > 0 ? "unpaid" : "not_applicable",
        statusHistory: [
          {
            status: "pending",
            changedBy: farmer,
            reason: `Operator-only booking requested (${effectiveType})`,
          },
        ],
      });

      await Promise.all([
        createUserNotification({
          userId: operatorDoc.user._id,
          title: "New Operator Booking Request",
          message: `Booking ${bookingNumber} requested for ${effectiveType} operator service at ${fieldLocation}.`,
          type: "booking",
          relatedBooking: bookingCreated._id,
        }),
        createUserNotification({
          userId: farmer,
          title: "Operator Booking Submitted",
          message: `Your booking ${bookingNumber} for ${operatorDoc.user?.name || "Operator"} (${effectiveType}, PKR ${priceBreakdown.total}) was sent and awaits operator confirmation.`,
          type: "booking",
          relatedBooking: bookingCreated._id,
        }),
        notifyAllAdmins({
          title: "New Operator Booking",
          message: `Booking ${bookingNumber} requested by ${req.user.name} for operator ${operatorDoc.user?.name || operatorDoc.operatorCode} (${effectiveType}, PKR ${priceBreakdown.total}) at ${fieldLocation}.`,
          type: "booking",
          relatedBooking: bookingCreated._id,
        }),
      ]);

      return res.status(201).json({
        message: "Operator Booking Request Sent Successfully",
        booking: bookingCreated,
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

    const operatorDoc = operatorId
      ? await Operator.findById(operatorId).populate("user", "accountStatus")
      : null;
    if (
      operatorId &&
      (!operatorDoc ||
        operatorDoc.verificationStatus !== "approved" ||
        operatorDoc.user?.accountStatus === "suspended")
    ) {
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

    const bookingCreated = await Booking.create({
      bookingNumber,
      bookingType: "equipment",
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
      ownerPaymentStatus:
        priceBreakdown.ownerPayable > 0 ? "unpaid" : "not_applicable",
      operatorPaymentStatus:
        priceBreakdown.operatorPayable > 0 ? "unpaid" : "not_applicable",
      statusHistory: [
        {
          status: "pending",
          changedBy: farmer,
          reason: "Booking requested",
        },
      ],
    });

    await Promise.all([
      createUserNotification({
        userId: equipmentDoc.owner,
        title: "New Booking Request",
        message: `Booking ${bookingNumber} requested for ${equipmentDoc.name} at ${fieldLocation}.`,
        type: "booking",
        relatedBooking: bookingCreated._id,
      }),
      createUserNotification({
        userId: farmer,
        title: "Booking Request Submitted",
        message: `Your booking ${bookingNumber} for ${equipmentDoc.name} (PKR ${priceBreakdown.total}) was sent to the owner and awaits response.`,
        type: "booking",
        relatedBooking: bookingCreated._id,
      }),
      notifyAllAdmins({
        title: "New Platform Booking",
        message: `Booking ${bookingNumber} requested by ${req.user.name} for ${equipmentDoc.name} (PKR ${priceBreakdown.total}) at ${fieldLocation}.`,
        type: "booking",
        relatedBooking: bookingCreated._id,
      }),
    ]);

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
