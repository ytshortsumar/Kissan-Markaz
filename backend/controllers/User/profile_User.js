import User from "../../models/User.js";
import { validateDgKhanDivision } from "../../utils/regionHelper.js";
import { createUserNotification } from "../../utils/notifyHelper.js";

export const getMe = async (req, res) => {
  const populated = await User.findById(req.user._id)
    .select("-password")
    .populate("favorites", "name category location pricePerDay pricePerHour images");
  return res.status(200).json({
    user: populated,
  });
};

export const updateMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (user.role !== "admin") {
      const regionCheck = validateDgKhanDivision({
        province: req.body.province ?? user.province,
        district: req.body.district ?? user.district,
        location: req.body.address ?? user.address,
        locationGeo: req.body.location ?? user.location,
      });
      if (!regionCheck.valid) {
        return res.status(400).json({ message: regionCheck.message });
      }
    }

    const simpleFields = [
      "name",
      "phone",
      "whatsappNumber",
      "fatherOrBusinessName",
      "profilePhoto",
      "province",
      "district",
      "tehsil",
      "address",
      "preferredLanguage",
      "cnicNumber",
      "cnicFrontImage",
      "cnicBackImage",
    ];

    for (const field of simpleFields) {
      if (req.body[field] !== undefined) {
        user[field] =
          typeof req.body[field] === "string"
            ? req.body[field].trim()
            : req.body[field];
      }
    }

    if (req.body.location !== undefined) {
      user.location = req.body.location;
    }

    if (req.body.farmDetails !== undefined && user.role === "farmer") {
      user.farmDetails = {
        ...(user.farmDetails?.toObject?.() || user.farmDetails || {}),
        ...req.body.farmDetails,
      };
    }

    if (req.body.ownerBusinessDetails !== undefined && user.role === "owner") {
      user.ownerBusinessDetails = {
        ...(user.ownerBusinessDetails?.toObject?.() ||
          user.ownerBusinessDetails ||
          {}),
        ...req.body.ownerBusinessDetails,
      };
    }

    if (req.body.submitKyc) {
      if (!user.cnicNumber || !user.cnicFrontImage || !user.cnicBackImage) {
        return res.status(400).json({
          message:
            "CNIC number, CNIC front photo, and CNIC back photo are required to submit verification",
        });
      }
      user.kycStatus = "pending";
      user.kycSubmittedAt = new Date();
      user.kycReviewNote = "";
    }

    await user.save();

    if (req.body.submitKyc) {
      await createUserNotification({
        userId: user._id,
        title: "KYC Documents Submitted",
        message: `Your KYC verification (${user.userCode || ""}) has been received and is pending Admin review.`,
        type: "system",
      }).catch(() => {});

      const admins = await User.find({ role: "admin" }).select("_id").lean();
      await Promise.all(
        admins.map((adm) =>
          createUserNotification({
            userId: adm._id,
            title: "New KYC Submission",
            message: `${user.name} (${user.userCode || user.role}) submitted KYC documents for approval.`,
            type: "system",
          }).catch(() => {}),
        ),
      );
    }

    const populated = await User.findById(user._id)
      .select("-password")
      .populate("favorites", "name category location pricePerDay pricePerHour images");

    return res.status(200).json({
      message: req.body.submitKyc
        ? "Verification documents submitted for Admin review"
        : "Profile Updated Successfully",
      user: populated,
    });
  } catch (error) {
    console.error("Update profile error:", error);

    return res.status(400).json({
      message: error.message || "Unable to update profile",
    });
  }
};
