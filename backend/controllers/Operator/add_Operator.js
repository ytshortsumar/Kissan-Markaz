import Operator from "../../models/Operator.js";
import User from "../../models/User.js";
import { generateCode } from "../../utils/codeGenerator.js";
import { validateDgKhanDivision } from "../../utils/regionHelper.js";
import { createUserNotification } from "../../utils/notifyHelper.js";

export const addOperator = async (req, res) => {
  try {
    const user = req.user._id;
    const skills = Array.isArray(req.body.skills) ? req.body.skills : [];
    const machineryTypes = Array.isArray(req.body.machineryTypes)
      ? req.body.machineryTypes
      : [];
    const languages = Array.isArray(req.body.languages)
      ? req.body.languages
      : [];
    const bio = req.body.bio?.trim();
    const experienceYears = Number(req.body.experienceYears) || 0;
    const cnicNumber = req.body.cnicNumber?.trim();
    const licenseNumber = req.body.licenseNumber?.trim();
    const licenseImage = req.body.licenseImage?.trim();
    const experienceCertificateImage = req.body.experienceCertificateImage?.trim();
    const emergencyContact = req.body.emergencyContact?.trim();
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
        machineryTypes,
        languages,
        bio,
        experienceYears,
        cnicNumber,
        licenseNumber,
        licenseImage,
        experienceCertificateImage,
        emergencyContact,
        pricePerHour,
        pricePerDay,
        pricePerAcre,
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
        message: `Your operator profile (${operatorCreated.operatorCode || ""}) and license documents were submitted for Admin approval.`,
        type: "system",
      }).catch(() => {});

      const admins = await User.find({ role: "admin" }).select("_id").lean();
      await Promise.all(
        admins.map((adm) =>
          createUserNotification({
            userId: adm._id,
            title: "New Operator Verification",
            message: `${req.user.name} (${operatorCreated.operatorCode || ""}) submitted operator documents for approval.`,
            type: "system",
          }).catch(() => {}),
        ),
      );
    }

    return res.status(201).json({
      message: "Operator Profile & Documents Saved Successfully",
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

export const getOperators = async (req, res) => {
  try {
    const filter = { isAvailable: true, verificationStatus: "approved" };

    if (req.query.serviceArea) {
      filter.serviceArea = {
        $regex: req.query.serviceArea.trim(),
        $options: "i",
      };
    }

    const operators = await Operator.find(filter)
      .populate("user", "name phone address isVerified")
      .sort({ experienceYears: -1 });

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
      "name phone email address",
    );

    return res.status(200).json({ operator });
  } catch (error) {
    console.error("Get my operator profile error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
