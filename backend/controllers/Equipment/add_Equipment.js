import Equipment from "../../models/Equipment.js";
import User from "../../models/User.js";
import { validateDgKhanDivision } from "../../utils/regionHelper.js";
import { createUserNotification } from "../../utils/notifyHelper.js";

export const addEquipment = async (req, res) => {
  try {
    const owner = req.user._id;
    const name = req.body.name?.trim();
    const category = req.body.category;
    const brand = req.body.brand?.trim();
    const model = req.body.model?.trim();
    const manufacturingYear = req.body.manufacturingYear
      ? Number(req.body.manufacturingYear)
      : undefined;
    const horsepower = req.body.horsepower?.trim();
    const capacity = req.body.capacity?.trim();
    const registrationOrSerialNumber = req.body.registrationOrSerialNumber?.trim();
    const ownershipDocument = req.body.ownershipDocument?.trim();
    const conditionNotes = req.body.conditionNotes?.trim();
    const compatibleCrops = Array.isArray(req.body.compatibleCrops)
      ? req.body.compatibleCrops.filter(Boolean)
      : [];
    const description = req.body.description?.trim();
    const pricePerHour =
      req.body.pricePerHour !== undefined && req.body.pricePerHour !== ""
        ? Number(req.body.pricePerHour)
        : undefined;
    const pricePerDay =
      req.body.pricePerDay !== undefined && req.body.pricePerDay !== ""
        ? Number(req.body.pricePerDay)
        : undefined;
    const pricePerAcre =
      req.body.pricePerAcre !== undefined && req.body.pricePerAcre !== ""
        ? Number(req.body.pricePerAcre)
        : undefined;
    const operatorIncluded = Boolean(req.body.operatorIncluded);
    const fuelIncluded = Boolean(req.body.fuelIncluded);
    const deliveryAvailable = Boolean(req.body.deliveryAvailable);
    const deliveryFee =
      req.body.deliveryFee !== undefined && req.body.deliveryFee !== ""
        ? Number(req.body.deliveryFee)
        : 0;
    const province = req.body.province?.trim() || "Punjab";
    const district = req.body.district?.trim() || "Dera Ghazi Khan";
    const tehsil = req.body.tehsil?.trim();
    const location =
      req.body.location?.trim() ||
      [tehsil, district].filter(Boolean).join(", ");
    const locationGeo =
      req.body.locationGeo?.coordinates?.length === 2
        ? {
            type: "Point",
            coordinates: req.body.locationGeo.coordinates.map(Number),
          }
        : undefined;
    const images = Array.isArray(req.body.images)
      ? req.body.images.filter(Boolean)
      : [];
    const status = req.body.status || "available";

    if (!name || !category || !location) {
      return res.status(400).json({
        message: "Name, category, and location are required",
      });
    }

    const regionCheck = validateDgKhanDivision({
      province,
      district,
      location,
      locationGeo,
    });
    if (!regionCheck.valid) {
      return res.status(400).json({ message: regionCheck.message });
    }

    if (
      pricePerHour === undefined &&
      pricePerDay === undefined &&
      pricePerAcre === undefined
    ) {
      return res.status(400).json({
        message: "Provide at least one price (per hour, per day, or per acre)",
      });
    }

    const equipmentCreated = await Equipment.create({
      owner,
      name,
      category,
      brand,
      model,
      manufacturingYear,
      horsepower,
      capacity,
      registrationOrSerialNumber,
      ownershipDocument,
      conditionNotes,
      compatibleCrops,
      description,
      pricePerHour,
      pricePerDay,
      pricePerAcre,
      operatorIncluded,
      fuelIncluded,
      deliveryAvailable,
      deliveryFee,
      province,
      district,
      tehsil,
      location,
      ...(locationGeo ? { locationGeo } : {}),
      images,
      status,
      verificationStatus: req.user.role === "admin" ? "approved" : "pending",
    });

    if (req.user.role !== "admin") {
      await createUserNotification({
        userId: owner,
        title: "Equipment Submitted for Review",
        message: `Your machine "${equipmentCreated.name}" (${equipmentCreated.equipmentCode || ""}) was submitted and is awaiting Admin verification.`,
        type: "system",
      }).catch(() => {});

      const admins = await User.find({ role: "admin" }).select("_id").lean();
      await Promise.all(
        admins.map((adm) =>
          createUserNotification({
            userId: adm._id,
            title: "New Machinery Listing",
            message: `${req.user.name} submitted "${equipmentCreated.name}" (${equipmentCreated.equipmentCode || ""}) for approval.`,
            type: "system",
          }).catch(() => {}),
        ),
      );
    }

    return res.status(201).json({
      message: "Equipment Created Successfully",
      equipment: equipmentCreated,
    });
  } catch (error) {
    console.error("Add equipment error:", error);

    return res.status(error.name === "ValidationError" ? 400 : 500).json({
      message:
        error.name === "ValidationError"
          ? error.message
          : "Something Went Wrong, Please Contact Support",
    });
  }
};
