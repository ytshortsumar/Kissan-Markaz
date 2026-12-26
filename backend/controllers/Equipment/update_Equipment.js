import Equipment from "../../models/Equipment.js";
import Booking from "../../models/Booking.js";
import { validateDgKhanDivision } from "../../utils/regionHelper.js";

export const updateEquipment = async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id);

    if (!equipment) {
      return res.status(404).json({
        message: "Equipment not found",
      });
    }

    if (
      String(equipment.owner) !== String(req.user._id) &&
      req.user.role !== "admin"
    ) {
      return res.status(403).json({
        message: "You can only edit your own equipment",
      });
    }

    const editableFields = [
      "name",
      "category",
      "brand",
      "model",
      "manufacturingYear",
      "horsepower",
      "capacity",
      "registrationOrSerialNumber",
      "ownershipDocument",
      "conditionNotes",
      "compatibleCrops",
      "description",
      "pricePerHour",
      "pricePerDay",
      "pricePerAcre",
      "operatorIncluded",
      "fuelIncluded",
      "deliveryAvailable",
      "deliveryFee",
      "province",
      "district",
      "tehsil",
      "location",
      "locationGeo",
      "images",
      "status",
    ];

    for (const field of editableFields) {
      if (req.body[field] !== undefined) {
        equipment[field] = req.body[field];
      }
    }

    if (
      req.body.resubmit &&
      ["rejected", "changes_requested"].includes(equipment.verificationStatus)
    ) {
      equipment.verificationStatus = "pending";
      equipment.moderationReason = "";
    }

    const regionCheck = validateDgKhanDivision({
      province: equipment.province,
      district: equipment.district,
      location: equipment.location,
      locationGeo: equipment.locationGeo,
    });
    if (!regionCheck.valid) {
      return res.status(400).json({ message: regionCheck.message });
    }

    await equipment.save();

    return res.status(200).json({
      message: "Equipment Updated Successfully",
      equipment,
    });
  } catch (error) {
    console.error("Update equipment error:", error);

    return res.status(error.name === "ValidationError" ? 400 : 500).json({
      message:
        error.name === "ValidationError"
          ? "Please check your equipment details and try again"
          : "Unable to update equipment",
    });
  }
};

export const deleteEquipment = async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id);

    if (!equipment) {
      return res.status(404).json({
        message: "Equipment not found",
      });
    }

    if (
      String(equipment.owner) !== String(req.user._id) &&
      req.user.role !== "admin"
    ) {
      return res.status(403).json({
        message: "You can only remove your own equipment",
      });
    }

    const hasBookings = await Booking.exists({ equipment: equipment._id });
    if (hasBookings) {
      equipment.status = "inactive";
      const regionCheck = validateDgKhanDivision({
      province: equipment.province,
      district: equipment.district,
      location: equipment.location,
      locationGeo: equipment.locationGeo,
    });
    if (!regionCheck.valid) {
      return res.status(400).json({ message: regionCheck.message });
    }

    await equipment.save();
      return res.status(200).json({
        message: "Equipment archived because it has booking history",
        equipment,
      });
    }

    await equipment.deleteOne();
    return res.status(200).json({
      message: "Equipment Deleted Successfully",
    });
  } catch (error) {
    console.error("Delete equipment error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
