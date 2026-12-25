import Availability from "../models/Availability.js";
import Booking from "../models/Booking.js";

export const findConflictingEquipmentIds = async (startDate, endDate) => {
  const bookingFilter = {
    status: { $in: ["accepted", "in_progress"] },
    startDate: { $lt: endDate },
    endDate: { $gt: startDate },
  };

  const availabilityFilter = {
    isAvailable: false,
    startDate: { $lt: endDate },
    endDate: { $gt: startDate },
  };

  const [bookedIds, blockedIds] = await Promise.all([
    Booking.distinct("equipment", bookingFilter),
    Availability.distinct("equipment", availabilityFilter),
  ]);

  return [...bookedIds, ...blockedIds];
};

export const hasEquipmentConflict = async (
  equipmentId,
  startDate,
  endDate,
  excludeBookingId = null,
) => {
  const bookingQuery = {
    equipment: equipmentId,
    status: { $in: ["accepted", "in_progress"] },
    startDate: { $lt: endDate },
    endDate: { $gt: startDate },
  };

  if (excludeBookingId) {
    bookingQuery._id = { $ne: excludeBookingId };
  }

  const [overlappingBooking, blockedSlot] = await Promise.all([
    Booking.findOne(bookingQuery).select("_id startDate endDate"),
    Availability.findOne({
      equipment: equipmentId,
      isAvailable: false,
      startDate: { $lt: endDate },
      endDate: { $gt: startDate },
    }).select("_id startDate endDate reason"),
  ]);

  return Boolean(overlappingBooking || blockedSlot);
};

export const calculatePriceBreakdown = ({
  equipment,
  operator = null,
  startDate,
  endDate,
  rentalUnit = "day",
  quantity,
  acres,
}) => {
  const msDiff = Math.max(1, endDate.getTime() - startDate.getTime());
  const days = Math.max(1, Math.ceil(msDiff / (1000 * 60 * 60 * 24)));
  const hours = Math.max(1, Math.ceil(msDiff / (1000 * 60 * 60)));

  let unitCount = days;
  let equipmentRate =
    equipment.pricePerDay ||
    (equipment.pricePerHour ? equipment.pricePerHour * 8 : equipment.pricePerAcre) ||
    0;

  if (rentalUnit === "hour") {
    unitCount = Math.max(1, Number(quantity) || hours);
    equipmentRate =
      equipment.pricePerHour ||
      (equipment.pricePerDay ? Math.round(equipment.pricePerDay / 8) : 0);
  } else if (rentalUnit === "acre") {
    unitCount = Math.max(1, Number(acres) || Number(quantity) || 1);
    equipmentRate = equipment.pricePerAcre || equipment.pricePerDay || 0;
  } else {
    unitCount = Math.max(1, Number(quantity) || days);
  }

  const rental = Math.round(unitCount * equipmentRate);

  let operatorCost = 0;
  if (operator && !equipment.operatorIncluded) {
    const services = Array.isArray(operator.machineryServices)
      ? operator.machineryServices
      : [];
    const matchingService =
      services.find(
        (s) =>
          s.machineryType === equipment.category &&
          s.isActive !== false &&
          s.verificationStatus === "approved",
      ) ||
      services.find(
        (s) => s.machineryType === equipment.category && s.isActive !== false,
      );

    const rateSource =
      matchingService &&
      (matchingService.pricePerDay ||
        matchingService.pricePerHour ||
        matchingService.pricePerAcre)
        ? matchingService
        : operator;

    let operatorRate =
      rateSource.pricePerDay ||
      (rateSource.pricePerHour ? rateSource.pricePerHour * 8 : rateSource.pricePerAcre) ||
      0;
    if (rentalUnit === "hour") {
      operatorRate = rateSource.pricePerHour || Math.round((rateSource.pricePerDay || 0) / 8);
    } else if (rentalUnit === "acre") {
      operatorRate = rateSource.pricePerAcre || rateSource.pricePerDay || 0;
    }
    operatorCost = Math.round(unitCount * operatorRate);
  }

  const platformFee = Math.round((rental + operatorCost) * 0.01);
  const total = rental + operatorCost + platformFee;

  return {
    unitCount,
    priceBreakdown: {
      rental,
      operator: operatorCost,
      platformFee,
      total,
    },
  };
};
