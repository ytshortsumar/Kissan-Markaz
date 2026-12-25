import mongoose from "mongoose";

const platformSettingSchema = mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: "global",
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    maintenanceTitle: {
      type: String,
      trim: true,
      default: "Kissan Markaz is Under Scheduled Maintenance",
    },
    maintenanceMessage: {
      type: String,
      trim: true,
      default:
        "We are upgrading our machinery and operator services for Dera Ghazi Khan Division. We will be back shortly — thank you for your patience.",
    },
    estimatedResumeAt: {
      type: String,
      trim: true,
      default: "",
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  },
);

export default mongoose.model("PlatformSetting", platformSettingSchema);
