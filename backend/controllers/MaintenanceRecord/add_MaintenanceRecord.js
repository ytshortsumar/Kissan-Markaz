import MaintenanceRecord from "../../models/MaintenanceRecord.js";
import Equipment from "../../models/Equipment.js";

export const addMaintenanceRecord = async (req, res) => {
  try {
    const equipmentId = req.body.equipment;
    const description = req.body.description?.trim();
    const maintenanceDate = req.body.maintenanceDate;
    const cost = req.body.cost !== undefined ? Number(req.body.cost) : 0;
    const nextMaintenanceDate = req.body.nextMaintenanceDate;

    if (!equipmentId || !description || !maintenanceDate) {
      return res.status(400).json({
        message: "Equipment, description, and maintenance date are required",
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
        message: "You can only add maintenance records for your own equipment",
      });
    }

    const parsedMaintenanceDate = new Date(maintenanceDate);
    const parsedNextMaintenanceDate = nextMaintenanceDate
      ? new Date(nextMaintenanceDate)
      : undefined;

    if (
      Number.isNaN(parsedMaintenanceDate.getTime()) ||
      (parsedNextMaintenanceDate &&
        Number.isNaN(parsedNextMaintenanceDate.getTime()))
    ) {
      return res.status(400).json({
        message: "Please provide valid maintenance dates",
      });
    }

    const maintenanceRecordCreated = await MaintenanceRecord.create({
      equipment: equipmentId,
      description,
      maintenanceDate: parsedMaintenanceDate,
      cost,
      performedBy: req.user._id,
      nextMaintenanceDate: parsedNextMaintenanceDate,
    });

    return res.status(201).json({
      message: "Maintenance Record Created Successfully",
      maintenanceRecord: maintenanceRecordCreated,
    });
  } catch (error) {
    console.error("Add maintenance record error:", error);

    return res.status(error.name === "ValidationError" ? 400 : 500).json({
      message:
        error.name === "ValidationError"
          ? error.message
          : "Something Went Wrong, Please Contact Support",
    });
  }
};

export const getMaintenanceByEquipment = async (req, res) => {
  try {
    const records = await MaintenanceRecord.find({
      equipment: req.params.equipmentId,
    })
      .select("description maintenanceDate nextMaintenanceDate cost createdAt")
      .sort({ maintenanceDate: -1 });

    return res.status(200).json({ records });
  } catch (error) {
    console.error("Get maintenance records error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
