import Availability from "../../models/Availability.js";
import Equipment from "../../models/Equipment.js";
import Booking from "../../models/Booking.js";

export const addAvailability = async (req, res) => {
  try {
    const equipmentId = req.body.equipment;
    const startDate = req.body.startDate;
    const endDate = req.body.endDate;
    const isAvailable =
      req.body.isAvailable !== undefined ? Boolean(req.body.isAvailable) : false;
    const reason = req.body.reason?.trim();

    if (!equipmentId || !startDate || !endDate) {
      return res.status(400).json({
        message: "Equipment, start date, and end date are required",
      });
    }

    const equipmentDoc = await Equipment.findById(equipmentId);
    if (!equipmentDoc) {
      return res.status(404).json({ message: "Equipment not found" });
    }

    if (
      String(equipmentDoc.owner) !== String(req.user._id) &&
      req.user.role !== "admin"
    ) {
      return res.status(403).json({
        message: "You can only manage availability for your own equipment",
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

    const availabilityCreated = await Availability.create({
      equipment: equipmentId,
      startDate: parsedStartDate,
      endDate: parsedEndDate,
      isAvailable,
      reason,
    });

    return res.status(201).json({
      message: "Availability Updated Successfully",
      availability: availabilityCreated,
    });
  } catch (error) {
    console.error("Add availability error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const getAvailability = async (req, res) => {
  try {
    const equipmentId = req.params.equipmentId;

    const [blocks, activeBookings] = await Promise.all([
      Availability.find({ equipment: equipmentId, isAvailable: false }).sort({
        startDate: 1,
      }),
      Booking.find({
        equipment: equipmentId,
        status: { $in: ["accepted", "in_progress"] },
      })
        .select("startDate endDate status bookingNumber")
        .sort({ startDate: 1 }),
    ]);

    return res.status(200).json({
      blocks,
      bookedRanges: activeBookings,
    });
  } catch (error) {
    console.error("Get availability error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const deleteAvailability = async (req, res) => {
  try {
    const block = await Availability.findById(req.params.id).populate(
      "equipment",
      "owner",
    );

    if (!block) {
      return res.status(404).json({ message: "Availability block not found" });
    }

    if (
      String(block.equipment?.owner) !== String(req.user._id) &&
      req.user.role !== "admin"
    ) {
      return res.status(403).json({
        message: "You can only remove your own availability blocks",
      });
    }

    await block.deleteOne();
    return res.status(200).json({ message: "Availability Block Removed" });
  } catch (error) {
    console.error("Delete availability error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
