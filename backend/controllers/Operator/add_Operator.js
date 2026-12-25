import mongoose from "mongoose";
import Operator from "../../models/Operator.js";
import User from "../../models/User.js";
import { generateCode } from "../../utils/codeGenerator.js";
import { validateDgKhanDivision } from "../../utils/regionHelper.js";
import { createUserNotification } from "../../utils/notifyHelper.js";

function toOptionalPositiveNumber(val) {
  if (val === undefined || val === null || val === "") return undefined;
  const num = Number(val);
  if (Number.isNaN(num) || num < 0) return undefined;
  return num;
}

function sanitizeImages(rawImages) {
  if (!Array.isArray(rawImages)) return [];
  return rawImages
    .map((u) => String(u || "").trim())
    .filter(Boolean)
    .slice(0, 6);
}

function normalizeServicePayload(entry, existingMatch = null, forcePending = false) {
  const machineryType = String(entry?.machineryType || "")
    .trim()
    .toLowerCase();
  if (!machineryType) {
    throw new Error("Each machinery service section must select a machinery type");
  }

  const nextStatus =
    !existingMatch
      ? "pending"
      : forcePending ||
          ["rejected", "changes_requested"].includes(existingMatch.verificationStatus)
        ? "pending"
        : existingMatch.verificationStatus;

  return {
    ...(existingMatch?._id ? { _id: existingMatch._id } : {}),
    serviceCode: existingMatch?.serviceCode || entry?.serviceCode || generateCode("SRV"),
    machineryType,
    machineTitle: entry?.machineTitle?.trim() || "",
    experienceYears: Math.max(0, Number(entry?.experienceYears) || 0),
    pricePerDay: toOptionalPositiveNumber(entry?.pricePerDay),
    pricePerHour: toOptionalPositiveNumber(entry?.pricePerHour),
    pricePerAcre: toOptionalPositiveNumber(entry?.pricePerAcre),
    serviceArea: entry?.serviceArea?.trim() || "",
    certificateNumber: entry?.certificateNumber?.trim() || "",
    description: entry?.description?.trim() || "",
    images: sanitizeImages(entry?.images),
    isActive: entry?.isActive !== undefined ? Boolean(entry.isActive) : true,
    verificationStatus: nextStatus,
    verificationNote:
      nextStatus === "pending" ? "" : existingMatch?.verificationNote || "",
  };
}

function deriveRootSummaries(services = [], fallback = {}) {
  const activeOrAll = services.filter((s) => s.isActive !== false);
  const pool = activeOrAll.length > 0 ? activeOrAll : services;

  const uniqueTypes = Array.from(
    new Set(pool.map((s) => s.machineryType).filter(Boolean)),
  );
  const fallbackTypes = Array.isArray(fallback.machineryTypes)
    ? fallback.machineryTypes
    : [];

  const maxExp =
    services.length > 0
      ? Math.max(...services.map((s) => Number(s.experienceYears) || 0))
      : 0;

  const firstDay = pool.find((s) => s.pricePerDay !== undefined)?.pricePerDay;
  const firstHour = pool.find((s) => s.pricePerHour !== undefined)?.pricePerHour;
  const firstAcre = pool.find((s) => s.pricePerAcre !== undefined)?.pricePerAcre;

  return {
    machineryTypes: uniqueTypes.length > 0 ? uniqueTypes : fallbackTypes,
    experienceYears:
      services.length > 0 ? maxExp : Math.max(0, Number(fallback.experienceYears) || 0),
    pricePerDay:
      toOptionalPositiveNumber(fallback.pricePerDay) ?? firstDay,
    pricePerHour:
      toOptionalPositiveNumber(fallback.pricePerHour) ?? firstHour,
    pricePerAcre:
      toOptionalPositiveNumber(fallback.pricePerAcre) ?? firstAcre,
  };
}

async function notifyAdminsOperatorUpdate(title, message) {
  const admins = await User.find({ role: "admin" }).select("_id").lean();
  await Promise.all(
    admins.map((adm) =>
      createUserNotification({
        userId: adm._id,
        title,
        message,
        type: "system",
      }).catch(() => {}),
    ),
  );
}

export const addOperator = async (req, res) => {
  try {
    const user = req.user._id;
    const skills = Array.isArray(req.body.skills) ? req.body.skills : [];
    const languages = Array.isArray(req.body.languages)
      ? req.body.languages
      : [];
    const bio = req.body.bio?.trim();
    const cnicNumber = req.body.cnicNumber?.trim();
    const licenseNumber = req.body.licenseNumber?.trim();
    const licenseImage = req.body.licenseImage?.trim();
    const experienceCertificateImage = req.body.experienceCertificateImage?.trim();
    const emergencyContact = req.body.emergencyContact?.trim();
    const serviceArea = req.body.serviceArea?.trim();
    const isAvailable =
      req.body.isAvailable !== undefined ? Boolean(req.body.isAvailable) : true;

    if (!serviceArea) {
      return res.status(400).json({
        message: "Service area is required",
      });
    }

    const regionCheck = validateDgKhanDivision({
      province: req.user?.province,
      district: req.user?.district,
      serviceArea,
    });
    if (!regionCheck.valid) {
      return res.status(400).json({ message: regionCheck.message });
    }

    const existing = await Operator.findOne({ user });
    const existingServices = existing?.machineryServices || [];

    let machineryServices = existingServices;
    if (Array.isArray(req.body.machineryServices)) {
      try {
        machineryServices = req.body.machineryServices.map((entry) => {
          const match = existingServices.find(
            (ex) =>
              (entry._id && String(ex._id) === String(entry._id)) ||
              (entry.serviceCode && ex.serviceCode === entry.serviceCode),
          );
          return normalizeServicePayload(
            entry,
            match,
            Boolean(req.body.submitVerification && !match),
          );
        });
      } catch (validationErr) {
        return res.status(400).json({ message: validationErr.message });
      }
    }

    const summaries = deriveRootSummaries(machineryServices, {
      machineryTypes: req.body.machineryTypes,
      experienceYears: req.body.experienceYears,
      pricePerDay: req.body.pricePerDay,
      pricePerHour: req.body.pricePerHour,
      pricePerAcre: req.body.pricePerAcre,
    });

    const nextVerificationStatus =
      req.body.submitVerification ||
      !existing ||
      ["rejected", "changes_requested"].includes(existing.verificationStatus)
        ? "pending"
        : existing.verificationStatus;

    const operatorCode = existing?.operatorCode || generateCode("OPR");

    const operatorCreated = await Operator.findOneAndUpdate(
      { user },
      {
        operatorCode,
        user,
        skills,
        machineryTypes: summaries.machineryTypes,
        machineryServices,
        languages,
        bio,
        experienceYears: summaries.experienceYears,
        cnicNumber,
        licenseNumber,
        licenseImage,
        experienceCertificateImage,
        emergencyContact,
        pricePerHour: summaries.pricePerHour,
        pricePerDay: summaries.pricePerDay,
        pricePerAcre: summaries.pricePerAcre,
        serviceArea,
        isAvailable,
        verificationStatus: nextVerificationStatus,
        ...(nextVerificationStatus === "pending" ? { verificationNote: "" } : {}),
      },
      { upsert: true, returnDocument: "after", runValidators: true },
    );

    if (req.body.submitVerification) {
      await User.findByIdAndUpdate(user, {
        ...(cnicNumber ? { cnicNumber } : {}),
        kycStatus: "pending",
        kycSubmittedAt: new Date(),
        kycReviewNote: "",
      });

      await createUserNotification({
        userId: user,
        title: "Operator Profile Submitted",
        message: `Your operator profile (${operatorCreated.operatorCode || ""}) with ${machineryServices.length} machinery service section(s) was submitted for Admin approval.`,
        type: "system",
      }).catch(() => {});

      await notifyAdminsOperatorUpdate(
        "New Operator Verification",
        `${req.user.name} (${operatorCreated.operatorCode || ""}) submitted operator documents and ${machineryServices.length} machinery service(s) for approval.`,
      );
    }

    return res.status(201).json({
      message: "Operator Profile, Machinery Services & Documents Saved Successfully",
      operator: operatorCreated,
    });
  } catch (error) {
    console.error("Add operator error:", error);

    return res.status(error.name === "ValidationError" ? 400 : 500).json({
      message:
        error.name === "ValidationError"
          ? error.message
          : "Something Went Wrong, Please Contact Support",
    });
  }
};

export const addOperatorService = async (req, res) => {
  try {
    const userId = req.user._id;
    let operator = await Operator.findOne({ user: userId });

    if (!operator) {
      const fallbackArea =
        req.body.serviceArea?.trim() ||
        [req.user?.tehsil, req.user?.district].filter(Boolean).join(", ") ||
        "Dera Ghazi Khan";

      const regionCheck = validateDgKhanDivision({
        province: req.user?.province,
        district: req.user?.district,
        serviceArea: fallbackArea,
      });
      if (!regionCheck.valid) {
        return res.status(400).json({ message: regionCheck.message });
      }

      operator = new Operator({
        operatorCode: generateCode("OPR"),
        user: userId,
        serviceArea: fallbackArea,
        cnicNumber: req.user?.cnicNumber,
        verificationStatus: "pending",
        machineryServices: [],
      });
    }

    if (req.body.serviceArea) {
      const areaCheck = validateDgKhanDivision({
        province: req.user?.province,
        district: req.user?.district,
        serviceArea: req.body.serviceArea,
      });
      if (!areaCheck.valid) {
        return res.status(400).json({ message: areaCheck.message });
      }
    }

    let normalized;
    try {
      normalized = normalizeServicePayload(req.body, null, true);
    } catch (validationErr) {
      return res.status(400).json({ message: validationErr.message });
    }

    operator.machineryServices.push(normalized);
    const summaries = deriveRootSummaries(operator.machineryServices, operator);
    operator.machineryTypes = summaries.machineryTypes;
    operator.experienceYears = summaries.experienceYears;
    operator.pricePerDay = summaries.pricePerDay;
    operator.pricePerHour = summaries.pricePerHour;
    operator.pricePerAcre = summaries.pricePerAcre;

    await operator.save();
    const createdService =
      operator.machineryServices[operator.machineryServices.length - 1];

    await createUserNotification({
      userId,
      title: "Machinery Service Submitted",
      message: `Your ${createdService.machineryType} operator service (${createdService.serviceCode}) was submitted for Admin review.`,
      type: "system",
    }).catch(() => {});

    await notifyAdminsOperatorUpdate(
      "New Operator Machinery Service",
      `${req.user.name} (${operator.operatorCode}) added ${createdService.machineryType} service (${createdService.serviceCode}) with ${createdService.images?.length || 0} photo(s) for review.`,
    );

    return res.status(201).json({
      message: "Machinery Service & Photos Submitted Successfully",
      operator,
      service: createdService,
    });
  } catch (error) {
    console.error("Add operator service error:", error);
    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const updateOperatorService = async (req, res) => {
  try {
    const { serviceId } = req.params;
    if (!mongoose.isValidObjectId(serviceId)) {
      return res.status(404).json({ message: "Machinery service not found" });
    }

    const operator = await Operator.findOne({ user: req.user._id });
    if (!operator) {
      return res.status(404).json({ message: "Operator profile not found" });
    }

    const existingService = operator.machineryServices.id(serviceId);
    if (!existingService) {
      return res.status(404).json({ message: "Machinery service not found" });
    }

    // Simple active/pause toggle keeps existing verification status
    const keys = Object.keys(req.body || {});
    const isOnlyToggle = keys.length === 1 && keys[0] === "isActive";

    if (isOnlyToggle) {
      existingService.isActive = Boolean(req.body.isActive);
    } else {
      if (req.body.serviceArea) {
        const areaCheck = validateDgKhanDivision({
          province: req.user?.province,
          district: req.user?.district,
          serviceArea: req.body.serviceArea,
        });
        if (!areaCheck.valid) {
          return res.status(400).json({ message: areaCheck.message });
        }
      }

      let updatedPayload;
      try {
        updatedPayload = normalizeServicePayload(
          {
            ...existingService.toObject(),
            ...req.body,
          },
          existingService,
          true,
        );
      } catch (validationErr) {
        return res.status(400).json({ message: validationErr.message });
      }

      existingService.set(updatedPayload);
    }

    const summaries = deriveRootSummaries(operator.machineryServices, operator);
    operator.machineryTypes = summaries.machineryTypes;
    operator.experienceYears = summaries.experienceYears;
    operator.pricePerDay = summaries.pricePerDay;
    operator.pricePerHour = summaries.pricePerHour;
    operator.pricePerAcre = summaries.pricePerAcre;

    await operator.save();

    if (!isOnlyToggle) {
      await notifyAdminsOperatorUpdate(
        "Operator Machinery Service Updated",
        `${req.user.name} (${operator.operatorCode}) updated ${existingService.machineryType} service (${existingService.serviceCode}) for review.`,
      );
    }

    return res.status(200).json({
      message: isOnlyToggle
        ? `Service marked ${existingService.isActive ? "active" : "paused"}`
        : "Machinery Service Updated & Submitted for Review",
      operator,
      service: existingService,
    });
  } catch (error) {
    console.error("Update operator service error:", error);
    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const deleteOperatorService = async (req, res) => {
  try {
    const { serviceId } = req.params;
    if (!mongoose.isValidObjectId(serviceId)) {
      return res.status(404).json({ message: "Machinery service not found" });
    }

    const operator = await Operator.findOne({ user: req.user._id });
    if (!operator) {
      return res.status(404).json({ message: "Operator profile not found" });
    }

    const existingService = operator.machineryServices.id(serviceId);
    if (!existingService) {
      return res.status(404).json({ message: "Machinery service not found" });
    }

    existingService.deleteOne();
    const summaries = deriveRootSummaries(operator.machineryServices, {});
    operator.machineryTypes = summaries.machineryTypes;
    operator.experienceYears = summaries.experienceYears;
    operator.pricePerDay = summaries.pricePerDay;
    operator.pricePerHour = summaries.pricePerHour;
    operator.pricePerAcre = summaries.pricePerAcre;

    await operator.save();

    return res.status(200).json({
      message: "Machinery service removed",
      operator,
    });
  } catch (error) {
    console.error("Delete operator service error:", error);
    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const getOperators = async (req, res) => {
  try {
    const filter = { isAvailable: true, verificationStatus: "approved" };

    if (req.query.serviceArea) {
      filter.serviceArea = {
        $regex: req.query.serviceArea.trim(),
        $options: "i",
      };
    }

    if (req.query.machineryType) {
      const mType = req.query.machineryType.trim().toLowerCase();
      filter.$or = [
        { machineryTypes: mType },
        {
          machineryServices: {
            $elemMatch: {
              machineryType: mType,
              isActive: { $ne: false },
              verificationStatus: "approved",
            },
          },
        },
      ];
    }

    const rawOperators = await Operator.find(filter)
      .populate(
        "user",
        "userCode name phone whatsappNumber address district tehsil province isVerified profilePhoto accountStatus",
      )
      .sort({ experienceYears: -1 })
      .lean();

    const operators = rawOperators
      .filter((op) => op.user && op.user.accountStatus !== "suspended")
      .map((op) => ({
        ...op,
        machineryServices: (op.machineryServices || []).filter(
          (srv) => srv.isActive !== false && srv.verificationStatus === "approved",
        ),
      }));

    return res.status(200).json({ operators });
  } catch (error) {
    console.error("Get operators error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const getMyOperatorProfile = async (req, res) => {
  try {
    const operator = await Operator.findOne({ user: req.user._id }).populate(
      "user",
      "name phone whatsappNumber email address",
    );

    return res.status(200).json({ operator });
  } catch (error) {
    console.error("Get my operator profile error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
