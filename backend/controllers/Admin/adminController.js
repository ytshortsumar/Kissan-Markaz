import mongoose from "mongoose";
import User from "../../models/User.js";
import Equipment from "../../models/Equipment.js";
import Operator from "../../models/Operator.js";
import Booking from "../../models/Booking.js";
import Availability from "../../models/Availability.js";
import MaintenanceRecord from "../../models/MaintenanceRecord.js";
import Dispute from "../../models/Dispute.js";
import Payment from "../../models/Payment.js";
import Review from "../../models/Review.js";
import AuditLog from "../../models/AuditLog.js";
import Notification from "../../models/Notification.js";
import PlatformSetting from "../../models/PlatformSetting.js";
import {
  getMaintenanceConfig,
  invalidateMaintenanceCache,
} from "../../middleware/maintenanceMiddleware.js";
import { escapeRegex } from "../../utils/regexHelper.js";
import { createUserNotification } from "../../utils/notifyHelper.js";
import {
  runInTransaction,
  deleteUserCascade,
  deleteEquipmentCascade,
  deleteOperatorCascade,
} from "../../utils/cascadeDeleteHelper.js";
import { expireStalePendingBookings } from "../../utils/bookingExpiryHelper.js";
import { deleteFirebaseAuthUser } from "../../config/firebaseAdmin.js";
import { getEmailStatus, sendAlertEmail } from "../../utils/emailHelper.js";

function summarizeByField(items, field, values) {
  const summary = { total: items.length };
  for (const val of values) {
    summary[val] = items.filter((item) => item[field] === val).length;
  }
  return summary;
}

export const getAdminDashboard = async (req, res) => {
  try {
    await expireStalePendingBookings().catch(() => {});

    const [
      allUsers,
      allEquipment,
      allOperators,
      allBookings,
      allDisputes,
      paidPayments,
    ] = await Promise.all([
      User.find().select("role kycStatus accountStatus").lean(),
      Equipment.find().select("verificationStatus status").lean(),
      Operator.find().select("verificationStatus").lean(),
      Booking.find().select("status paymentStatus totalPrice priceBreakdown createdAt").lean(),
      Dispute.find().select("status").lean(),
      Payment.find({ status: "completed" }).select("amount").lean(),
    ]);

    const owners = allUsers.filter((u) => u.role === "owner");
    const farmers = allUsers.filter((u) => u.role === "farmer");
    const kycStatuses = [
      "approved",
      "pending",
      "rejected",
      "changes_requested",
      "not_submitted",
    ];
    const eqStatuses = ["approved", "pending", "rejected", "changes_requested"];

    const counts = {
      owners: summarizeByField(owners, "kycStatus", kycStatuses),
      farmers: summarizeByField(farmers, "kycStatus", kycStatuses),
      operators: summarizeByField(allOperators, "verificationStatus", eqStatuses),
      equipment: {
        ...summarizeByField(allEquipment, "verificationStatus", eqStatuses),
        maintenance: allEquipment.filter((e) => e.status === "maintenance").length,
      },
      bookings: summarizeByField(allBookings, "status", [
        "pending",
        "accepted",
        "in_progress",
        "completed",
        "cancelled",
        "rejected",
        "expired",
        "disputed",
      ]),
      disputes: summarizeByField(allDisputes, "status", [
        "open",
        "under_review",
        "resolved",
        "rejected",
      ]),
    };

    const totalRevenue = paidPayments.reduce((sum, p) => sum + (p.amount || 0), 0);

    const activeBookings = allBookings.filter(
      (b) => !["cancelled", "rejected", "expired"].includes(b.status),
    );
    const paidBookings = allBookings.filter((b) => b.paymentStatus === "paid");
    const unpaidActiveBookings = activeBookings.filter(
      (b) => b.paymentStatus !== "paid",
    );

    const earnedCommission1Percent = paidBookings.reduce(
      (sum, b) =>
        sum + (b.priceBreakdown?.platformFee ?? Math.round((b.totalPrice || 0) * 0.01)),
      0,
    );
    const pendingCommission1Percent = unpaidActiveBookings.reduce(
      (sum, b) =>
        sum + (b.priceBreakdown?.platformFee ?? Math.round((b.totalPrice || 0) * 0.01)),
      0,
    );
    const paidGrossVolume = paidBookings.reduce(
      (sum, b) => sum + (b.totalPrice || 0),
      0,
    );

    const monthlyMap = new Map();
    for (const b of activeBookings) {
      const dt = b.createdAt ? new Date(b.createdAt) : new Date();
      const monthKey = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
      const row = monthlyMap.get(monthKey) || {
        month: monthKey,
        bookingsCount: 0,
        paidCount: 0,
        grossVolume: 0,
        commission1Percent: 0,
      };
      row.bookingsCount += 1;
      if (b.paymentStatus === "paid") {
        row.paidCount += 1;
        row.grossVolume += b.totalPrice || 0;
        row.commission1Percent +=
          b.priceBreakdown?.platformFee ?? Math.round((b.totalPrice || 0) * 0.01);
      }
      monthlyMap.set(monthKey, row);
    }

    const monthlyBreakdown = Array.from(monthlyMap.values())
      .sort((a, b) => b.month.localeCompare(a.month))
      .slice(0, 6);

    return res.status(200).json({
      counts,
      commissionReport: {
        paidGrossVolume,
        earnedCommission1Percent,
        pendingCommission1Percent,
        paidBookingsCount: paidBookings.length,
        monthlyBreakdown,
      },
      metrics: {
        totalUsers: allUsers.length,
        pendingKyc: counts.owners.pending + counts.farmers.pending,
        totalEquipment: allEquipment.filter((e) => e.status !== "inactive").length,
        pendingEquipment: counts.equipment.pending,
        pendingOperators: counts.operators.pending,
        totalBookings: counts.bookings.total,
        completedBookings: counts.bookings.completed,
        openDisputes: counts.disputes.open + counts.disputes.under_review,
        totalRevenue,
      },
    });
  } catch (error) {
    console.error("Admin dashboard error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const getAdminUsers = async (req, res) => {
  try {
    const filter = {};
    if (req.query.role && req.query.role !== "all") {
      filter.role = req.query.role;
    }
    if (req.query.kycStatus && req.query.kycStatus !== "all") {
      filter.kycStatus = req.query.kycStatus;
    }
    if (req.query.search) {
      const keyword = escapeRegex(req.query.search.trim());
      filter.$or = [
        { userCode: { $regex: keyword, $options: "i" } },
        { name: { $regex: keyword, $options: "i" } },
        { email: { $regex: keyword, $options: "i" } },
        { cnicNumber: { $regex: keyword, $options: "i" } },
        { phone: { $regex: keyword, $options: "i" } },
      ];
    }

    const [users, allEquipment] = await Promise.all([
      User.find(filter)
        .select("-password")
        .sort({ kycSubmittedAt: -1, createdAt: -1 })
        .limit(100)
        .lean(),
      Equipment.find().sort({ createdAt: -1 }).lean(),
    ]);

    const equipmentByOwner = new Map();
    for (const eq of allEquipment) {
      const key = String(eq.owner);
      if (!equipmentByOwner.has(key)) equipmentByOwner.set(key, []);
      equipmentByOwner.get(key).push(eq);
    }

    const enrichedUsers = users.map((u) => {
      const owned = equipmentByOwner.get(String(u._id)) || [];
      return {
        ...u,
        equipmentList: owned,
        equipmentSummary: {
          total: owned.length,
          approved: owned.filter((e) => e.verificationStatus === "approved").length,
          pending: owned.filter((e) => e.verificationStatus === "pending").length,
          rejected: owned.filter((e) => e.verificationStatus === "rejected").length,
          changes_requested: owned.filter(
            (e) => e.verificationStatus === "changes_requested",
          ).length,
          maintenance: owned.filter((e) => e.status === "maintenance").length,
        },
      };
    });

    return res.status(200).json({ users: enrichedUsers });
  } catch (error) {
    console.error("Admin users error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const reviewAdminUserKyc = async (req, res) => {
  try {
    const kycStatus = req.body.kycStatus;
    const reason = req.body.reason?.trim() || "";

    if (!["approved", "rejected", "changes_requested"].includes(kycStatus)) {
      return res.status(400).json({ message: "Invalid KYC decision" });
    }

    if (["rejected", "changes_requested"].includes(kycStatus) && !reason) {
      return res.status(400).json({
        message: "Please provide a clear reason when rejecting or requesting changes",
      });
    }

    const user = await User.findById(req.params.id).select("-password");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    user.kycStatus = kycStatus;
    user.kycReviewNote = reason;
    user.kycReviewedAt = new Date();
    user.kycReviewedBy = req.user._id;
    user.isVerified = kycStatus === "approved";
    await user.save();

    await Promise.all([
      AuditLog.create({
        performedBy: req.user._id,
        action: `USER_KYC_${kycStatus.toUpperCase()}`,
        targetType: "User",
        targetId: user._id,
        details: reason || `KYC ${kycStatus} for ${user.userCode || user.name}`,
      }),
      createUserNotification({
        userId: user._id,
        title: `Verification ${kycStatus.replace("_", " ")}`,
        message: reason
          ? `Your account verification was ${kycStatus.replace("_", " ")}: ${reason}`
          : `Your account verification has been ${kycStatus}.`,
        type: "system",
      }),
    ]);

    return res.status(200).json({
      message: `User KYC marked ${kycStatus.replace("_", " ")}`,
      user,
    });
  } catch (error) {
    console.error("Admin KYC review error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const updateAdminUserStatus = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const reason = req.body.reason?.trim() || "";
    if (req.body.accountStatus === "suspended" && !reason) {
      return res.status(400).json({
        message: "Please provide a reason before suspending an account",
      });
    }

    if (req.body.accountStatus) {
      user.accountStatus = req.body.accountStatus;
      user.accountStatusReason = reason;
    }
    if (req.body.isVerified !== undefined) {
      user.isVerified = Boolean(req.body.isVerified);
    }
    await user.save();

    await Promise.all([
      AuditLog.create({
        performedBy: req.user._id,
        action: `USER_STATUS_${user.accountStatus.toUpperCase()}`,
        targetType: "User",
        targetId: user._id,
        details:
          reason ||
          `${user.userCode || user.name}: Verified=${user.isVerified}, Status=${user.accountStatus}`,
      }),
      createUserNotification({
        userId: user._id,
        title: `Account ${user.accountStatus}`,
        message: reason
          ? `Account status changed to ${user.accountStatus}: ${reason}`
          : `Your account status is now ${user.accountStatus}.`,
        type: "system",
      }),
    ]);

    return res.status(200).json({
      message: "User status updated",
      user,
    });
  } catch (error) {
    console.error("Admin update user error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const deleteAdminUser = async (req, res) => {
  try {
    const reason = req.body?.reason?.trim();
    if (!reason) {
      return res.status(400).json({
        message: "Please provide a reason to delete this user account",
      });
    }

    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({
        message: "You cannot delete your own admin account",
      });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const stats = await runInTransaction(async (session) => {
      const deletedStats = await deleteUserCascade({
        userId: user._id,
        session,
      });

      await AuditLog.create(
        [
          {
            performedBy: req.user._id,
            action: "USER_DELETED",
            targetType: "User",
            targetId: user._id,
            details: `ACID Cascade Deleted ${user.userCode || ""} ${user.name} (${user.email}): ${deletedStats.deletedEquipmentCount} machine(s), ${deletedStats.deletedOperatorsCount} operator(s), ${deletedStats.deletedBookingsCount} booking(s) removed. Reason: ${reason}`,
          },
        ],
        { session },
      );

      return deletedStats;
    });

    const fbSync = await deleteFirebaseAuthUser({
      uid: user.firebaseUid,
      email: user.email,
    });

    return res.status(200).json({
      message: `User ${user.name}, ${stats.deletedEquipmentCount} machinery listing(s), and ${stats.deletedBookingsCount} booking(s) deleted consistently${
        fbSync.deleted ? " (also removed from Firebase Auth)" : ""
      }`,
      firebaseAuthDeleted: fbSync.deleted,
    });
  } catch (error) {
    console.error("Admin delete user error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const getAdminEquipment = async (req, res) => {
  try {
    const filter = {};
    if (req.query.verificationStatus && req.query.verificationStatus !== "all") {
      filter.verificationStatus = req.query.verificationStatus;
    }

    const equipment = await Equipment.find(filter)
      .populate(
        "owner",
        "userCode name email phone whatsappNumber cnicNumber kycStatus isVerified district province",
      )
      .sort({ createdAt: -1 })
      .limit(100);

    return res.status(200).json({ equipment });
  } catch (error) {
    console.error("Admin equipment error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const verifyAdminEquipment = async (req, res) => {
  try {
    const verificationStatus = req.body.verificationStatus;
    const reason = req.body.reason?.trim() || "";

    if (
      !["approved", "rejected", "changes_requested", "pending"].includes(
        verificationStatus,
      )
    ) {
      return res.status(400).json({ message: "Invalid verification status" });
    }

    if (
      ["rejected", "changes_requested"].includes(verificationStatus) &&
      !reason
    ) {
      return res.status(400).json({
        message: "Please provide a reason when rejecting or requesting changes",
      });
    }

    const equipment = await Equipment.findByIdAndUpdate(
      req.params.id,
      {
        verificationStatus,
        moderationReason: reason,
        reviewedAt: new Date(),
        reviewedBy: req.user._id,
      },
      { returnDocument: "after" },
    );

    if (!equipment) {
      return res.status(404).json({ message: "Equipment not found" });
    }

    await Promise.all([
      AuditLog.create({
        performedBy: req.user._id,
        action: `EQUIPMENT_${verificationStatus.toUpperCase()}`,
        targetType: "Equipment",
        targetId: equipment._id,
        details: reason
          ? `${equipment.equipmentCode || ""} ${equipment.name} marked ${verificationStatus}: ${reason}`
          : `${equipment.equipmentCode || ""} ${equipment.name} marked ${verificationStatus}`,
      }),
      createUserNotification({
        userId: equipment.owner,
        title: `Listing ${verificationStatus.replace("_", " ")}`,
        message: reason
          ? `Your equipment "${equipment.name}" (${equipment.equipmentCode || ""}) was ${verificationStatus.replace("_", " ")}: ${reason}`
          : `Your equipment "${equipment.name}" (${equipment.equipmentCode || ""}) has been ${verificationStatus} by admin.`,
        type: "system",
      }),
    ]);

    return res.status(200).json({
      message: `Equipment ${verificationStatus.replace("_", " ")}`,
      equipment,
    });
  } catch (error) {
    console.error("Admin verify equipment error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const updateAdminEquipmentStatus = async (req, res) => {
  try {
    const status = req.body.status;
    const reason = req.body.reason?.trim() || "";

    if (!["available", "maintenance", "inactive"].includes(status)) {
      return res.status(400).json({ message: "Invalid equipment operational status" });
    }

    if (status !== "available" && !reason) {
      return res.status(400).json({
        message: "Please provide a reason when marking a machine faulty or inactive",
      });
    }

    const equipment = await Equipment.findByIdAndUpdate(
      req.params.id,
      {
        status,
        ...(reason ? { moderationReason: reason } : {}),
      },
      { returnDocument: "after" },
    );

    if (!equipment) {
      return res.status(404).json({ message: "Equipment not found" });
    }

    await Promise.all([
      AuditLog.create({
        performedBy: req.user._id,
        action: `EQUIPMENT_STATUS_${status.toUpperCase()}`,
        targetType: "Equipment",
        targetId: equipment._id,
        details: reason
          ? `${equipment.equipmentCode || ""} ${equipment.name} marked ${status}: ${reason}`
          : `${equipment.equipmentCode || ""} ${equipment.name} marked ${status}`,
      }),
      createUserNotification({
        userId: equipment.owner,
        title: `Machine Status: ${status}`,
        message: reason
          ? `Your machine "${equipment.name}" was marked ${status} by admin: ${reason}`
          : `Your machine "${equipment.name}" status was updated to ${status}.`,
        type: "system",
      }),
    ]);

    return res.status(200).json({
      message: `Equipment status set to ${status}`,
      equipment,
    });
  } catch (error) {
    console.error("Admin update equipment status error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const deleteAdminEquipment = async (req, res) => {
  try {
    const reason = req.body?.reason?.trim();
    if (!reason) {
      return res.status(400).json({
        message: "Please provide a reason to delete this listing",
      });
    }

    const equipment = await Equipment.findById(req.params.id);
    if (!equipment) {
      return res.status(404).json({ message: "Equipment not found" });
    }

    const stats = await runInTransaction(async (session) => {
      const deletedStats = await deleteEquipmentCascade({
        equipmentIds: [equipment._id],
        session,
      });

      await AuditLog.create(
        [
          {
            performedBy: req.user._id,
            action: "EQUIPMENT_DELETED",
            targetType: "Equipment",
            targetId: equipment._id,
            details: `ACID Cascade Deleted ${equipment.equipmentCode || ""} "${equipment.name}" and ${deletedStats.deletedBookingsCount} booking(s). Reason: ${reason}`,
          },
        ],
        { session },
      );

      return deletedStats;
    });

    await createUserNotification({
      userId: equipment.owner,
      title: "Listing Removed by Admin",
      message: `Your equipment "${equipment.name}" was removed by admin. Reason: ${reason}`,
      type: "system",
    });

    return res.status(200).json({
      message: `Equipment "${equipment.name}" and ${stats.deletedBookingsCount} booking(s) deleted`,
    });
  } catch (error) {
    console.error("Admin delete equipment error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const getAdminOperators = async (req, res) => {
  try {
    const filter = {};
    if (req.query.verificationStatus && req.query.verificationStatus !== "all") {
      filter.verificationStatus = req.query.verificationStatus;
    }

    const operators = await Operator.find(filter)
      .populate(
        "user",
        "userCode name email phone whatsappNumber fatherOrBusinessName cnicNumber cnicFrontImage cnicBackImage profilePhoto province district tehsil address kycStatus accountStatus isVerified",
      )
      .sort({ createdAt: -1 })
      .limit(100);

    return res.status(200).json({ operators });
  } catch (error) {
    console.error("Admin operators error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const verifyAdminOperator = async (req, res) => {
  try {
    const verificationStatus = req.body.verificationStatus;
    const reason = req.body.reason?.trim() || "";

    if (
      !["approved", "rejected", "changes_requested"].includes(verificationStatus)
    ) {
      return res.status(400).json({ message: "Invalid operator decision" });
    }

    if (
      ["rejected", "changes_requested"].includes(verificationStatus) &&
      !reason
    ) {
      return res.status(400).json({
        message: "Please provide a reason when rejecting or requesting changes",
      });
    }

    const operator = await Operator.findById(req.params.id);

    if (!operator) {
      return res.status(404).json({ message: "Operator profile not found" });
    }

    operator.verificationStatus = verificationStatus;
    operator.verificationNote = reason;
    if (verificationStatus === "approved" && Array.isArray(operator.machineryServices)) {
      operator.machineryServices.forEach((srv) => {
        if (srv.verificationStatus === "pending") {
          srv.verificationStatus = "approved";
          srv.verificationNote = reason || "Approved with operator profile";
        }
      });
    }
    await operator.save();

    await User.findByIdAndUpdate(operator.user, {
      kycStatus: verificationStatus,
      kycReviewNote: reason,
      kycReviewedAt: new Date(),
      kycReviewedBy: req.user._id,
      isVerified: verificationStatus === "approved",
    });

    await Promise.all([
      AuditLog.create({
        performedBy: req.user._id,
        action: `OPERATOR_${verificationStatus.toUpperCase()}`,
        targetType: "Operator",
        targetId: operator._id,
        details: reason || `${operator.operatorCode || "Operator"} marked ${verificationStatus}`,
      }),
      createUserNotification({
        userId: operator.user,
        title: `Operator Profile ${verificationStatus.replace("_", " ")}`,
        message: reason
          ? `Your operator verification was ${verificationStatus.replace("_", " ")}: ${reason}`
          : `Your operator profile has been ${verificationStatus}.`,
        type: "system",
      }),
    ]);

    return res.status(200).json({
      message: `Operator ${verificationStatus.replace("_", " ")}`,
      operator,
    });
  } catch (error) {
    console.error("Admin verify operator error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const verifyAdminOperatorService = async (req, res) => {
  try {
    const { id, serviceId } = req.params;
    const verificationStatus = req.body.verificationStatus;
    const reason = req.body.reason?.trim() || "";

    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(serviceId)) {
      return res.status(404).json({ message: "Operator or service not found" });
    }

    if (
      !["approved", "rejected", "changes_requested"].includes(verificationStatus)
    ) {
      return res.status(400).json({ message: "Invalid service decision" });
    }

    if (
      ["rejected", "changes_requested"].includes(verificationStatus) &&
      !reason
    ) {
      return res.status(400).json({
        message: "Please provide a reason when rejecting or requesting changes",
      });
    }

    const operator = await Operator.findById(id);
    if (!operator) {
      return res.status(404).json({ message: "Operator profile not found" });
    }

    const service = operator.machineryServices.id(serviceId);
    if (!service) {
      return res.status(404).json({ message: "Machinery service section not found" });
    }

    service.verificationStatus = verificationStatus;
    service.verificationNote = reason;
    await operator.save();

    await Promise.all([
      AuditLog.create({
        performedBy: req.user._id,
        action: `OPERATOR_SERVICE_${verificationStatus.toUpperCase()}`,
        targetType: "Operator",
        targetId: operator._id,
        details:
          reason ||
          `${operator.operatorCode || "Operator"} service ${service.serviceCode || service.machineryType} marked ${verificationStatus}`,
      }),
      createUserNotification({
        userId: operator.user,
        title: `Machinery Service ${verificationStatus.replace("_", " ")}`,
        message: reason
          ? `Your ${service.machineryType} service (${service.serviceCode || ""}) was ${verificationStatus.replace("_", " ")}: ${reason}`
          : `Your ${service.machineryType} operator service (${service.serviceCode || ""}) has been ${verificationStatus}.`,
        type: "system",
      }),
    ]);

    return res.status(200).json({
      message: `${service.machineryType} service ${verificationStatus.replace("_", " ")}`,
      operator,
      service,
    });
  } catch (error) {
    console.error("Admin verify operator service error:", error);
    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const deleteAdminOperator = async (req, res) => {
  try {
    const reason = req.body?.reason?.trim();
    if (!reason) {
      return res.status(400).json({
        message: "Please provide a reason to delete this operator profile",
      });
    }

    const operator = await Operator.findById(req.params.id);
    if (!operator) {
      return res.status(404).json({ message: "Operator profile not found" });
    }

    const stats = await runInTransaction(async (session) => {
      const deletedStats = await deleteOperatorCascade({
        operatorIds: [operator._id],
        session,
      });

      await AuditLog.create(
        [
          {
            performedBy: req.user._id,
            action: "OPERATOR_DELETED",
            targetType: "Operator",
            targetId: operator._id,
            details: `ACID Cascade Deleted Operator ${operator.operatorCode || ""} and ${deletedStats.deletedBookingsCount} booking(s). Reason: ${reason}`,
          },
        ],
        { session },
      );

      return deletedStats;
    });

    await createUserNotification({
      userId: operator.user,
      title: "Operator Profile Removed",
      message: `Your operator profile was removed by admin. Reason: ${reason}`,
      type: "system",
    });

    return res.status(200).json({
      message: `Operator profile and ${stats.deletedBookingsCount} booking(s) deleted`,
    });
  } catch (error) {
    console.error("Admin delete operator error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const getAdminBookings = async (req, res) => {
  try {
    await expireStalePendingBookings().catch(() => {});

    const rawBookings = await Booking.find()
      .populate(
        "equipment",
        "equipmentCode name category location district tehsil province images registrationOrSerialNumber pricePerDay pricePerHour pricePerAcre",
      )
      .populate(
        "farmer",
        "userCode name email phone whatsappNumber cnicNumber address tehsil district province farmDetails kycStatus",
      )
      .populate(
        "owner",
        "userCode name email phone whatsappNumber cnicNumber address tehsil district province ownerBusinessDetails kycStatus",
      )
      .populate({
        path: "operator",
        select: "operatorCode serviceArea experienceYears",
        populate: { path: "user", select: "userCode name phone whatsappNumber" },
      })
      .populate("statusHistory.changedBy", "name role")
      .sort({ createdAt: -1 })
      .limit(200);

    const bookingIds = rawBookings.map((b) => b._id);
    const [payments, reviews] =
      bookingIds.length > 0
        ? await Promise.all([
            Payment.find({ booking: { $in: bookingIds } })
              .sort({ createdAt: -1 })
              .lean(),
            Review.find({ booking: { $in: bookingIds } })
              .select("booking rating comment createdAt")
              .lean(),
          ])
        : [[], []];

    const latestPaymentByBooking = new Map();
    const ownerPaymentByBooking = new Map();
    const operatorPaymentByBooking = new Map();
    for (const p of payments) {
      const k = String(p.booking);
      if (!latestPaymentByBooking.has(k)) latestPaymentByBooking.set(k, p);
      const role = p.recipientRole || "owner";
      if (role === "operator" && !operatorPaymentByBooking.has(k)) {
        operatorPaymentByBooking.set(k, p);
      } else if (role === "owner" && !ownerPaymentByBooking.has(k)) {
        ownerPaymentByBooking.set(k, p);
      }
    }
    const reviewByBooking = new Map(reviews.map((r) => [String(r.booking), r]));

    const bookings = rawBookings.map((b) => {
      const plain = typeof b.toObject === "function" ? b.toObject() : { ...b };
      const k = String(plain._id);
      return {
        ...plain,
        latestPayment: latestPaymentByBooking.get(k) || null,
        ownerPayment: ownerPaymentByBooking.get(k) || null,
        operatorPayment: operatorPaymentByBooking.get(k) || null,
        myReview: reviewByBooking.get(k) || null,
      };
    });

    return res.status(200).json({ bookings });
  } catch (error) {
    console.error("Admin bookings error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const getAdminDisputes = async (req, res) => {
  try {
    const disputes = await Dispute.find()
      .populate("booking", "bookingNumber status totalPrice fieldLocation")
      .populate("raisedBy", "userCode name email phone role")
      .sort({ createdAt: -1 })
      .limit(100);

    return res.status(200).json({ disputes });
  } catch (error) {
    console.error("Admin disputes error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const resolveAdminDispute = async (req, res) => {
  try {
    const status = req.body.status || "resolved";
    const resolution = req.body.resolution?.trim();

    if (!["under_review", "resolved", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Invalid dispute status" });
    }

    if (!resolution) {
      return res.status(400).json({
        message: "Please write a resolution note/reason for this dispute",
      });
    }

    const dispute = await Dispute.findByIdAndUpdate(
      req.params.id,
      {
        status,
        resolution,
        resolvedBy: req.user._id,
        resolvedAt: new Date(),
      },
      { returnDocument: "after" },
    );

    if (!dispute) {
      return res.status(404).json({ message: "Dispute not found" });
    }

    await AuditLog.create({
      performedBy: req.user._id,
      action: `DISPUTE_${status.toUpperCase()}`,
      targetType: "Dispute",
      targetId: dispute._id,
      details: resolution,
    });

    return res.status(200).json({
      message: "Dispute updated",
      dispute,
    });
  } catch (error) {
    console.error("Admin resolve dispute error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const getAdminAuditLogs = async (req, res) => {
  try {
    const logs = await AuditLog.find()
      .populate("performedBy", "userCode name email role")
      .sort({ createdAt: -1 })
      .limit(100);

    return res.status(200).json({ logs });
  } catch (error) {
    console.error("Admin audit logs error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const getAdminEmailStatus = async (_req, res) => {
  const recentLogs = await Notification.find({
    recipientEmail: { $exists: true, $ne: "" },
  })
    .select("title recipientEmail emailStatus emailProvider emailError createdAt")
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();

  return res.status(200).json({
    ...getEmailStatus(),
    recentLogs,
  });
};

export const sendAdminTestEmail = async (req, res) => {
  const targetEmail = req.body?.to?.trim() || req.user.email;
  const result = await sendAlertEmail({
    to: targetEmail,
    subject: "Kissan Markaz — Live Email Service Test",
    text: `Assalam-o-Alaikum! Your Kissan Markaz email service (${getEmailStatus().provider}) is working on the live server.`,
  });

  if (!result.sent) {
    return res.status(502).json({
      message: `Email failed (${result.provider}): ${result.reason}`,
      ...result,
    });
  }

  return res.status(200).json({
    message: `Test email sent to ${targetEmail} via ${result.provider}`,
    ...result,
  });
};

export const getAdminMaintenance = async (_req, res) => {
  const config = await getMaintenanceConfig();
  return res.status(200).json(config);
};

export const updateAdminMaintenance = async (req, res) => {
  try {
    const maintenanceMode = Boolean(req.body.maintenanceMode);
    const maintenanceTitle =
      req.body.maintenanceTitle?.trim() ||
      "Kissan Markaz is Under Scheduled Maintenance";
    const maintenanceMessage =
      req.body.maintenanceMessage?.trim() ||
      "We are upgrading our machinery and operator services for Dera Ghazi Khan Division. We will be back shortly — thank you for your patience.";
    const estimatedResumeAt = req.body.estimatedResumeAt?.trim() || "";

    const updated = await PlatformSetting.findOneAndUpdate(
      { key: "global" },
      {
        key: "global",
        maintenanceMode,
        maintenanceTitle,
        maintenanceMessage,
        estimatedResumeAt,
        updatedBy: req.user._id,
      },
      { upsert: true, returnDocument: "after" },
    );

    invalidateMaintenanceCache();

    await AuditLog.create({
      performedBy: req.user._id,
      action: maintenanceMode
        ? "MAINTENANCE_MODE_ENABLED"
        : "MAINTENANCE_MODE_DISABLED",
      targetType: "PlatformSetting",
      targetId: updated._id,
      details: maintenanceMode
        ? `Maintenance enabled (${estimatedResumeAt || "no ETA"}): ${maintenanceTitle}`
        : "Maintenance disabled — website restored to live public access",
    });

    return res.status(200).json({
      message: maintenanceMode
        ? "Maintenance Mode ENABLED — Public visitors now see the maintenance screen."
        : "Maintenance Mode DISABLED — Website is back LIVE for everyone.",
      maintenanceMode: updated.maintenanceMode,
      maintenanceTitle: updated.maintenanceTitle,
      maintenanceMessage: updated.maintenanceMessage,
      estimatedResumeAt: updated.estimatedResumeAt,
    });
  } catch (error) {
    console.error("Update maintenance mode error:", error);
    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
