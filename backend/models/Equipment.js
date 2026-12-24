import mongoose from "mongoose";
import { generateCode } from "../utils/codeGenerator.js";

const equipmentSchema = mongoose.Schema(
  {
    equipmentCode: {
      type: String,
      unique: true,
      sparse: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: [
        "tractor",
        "harvester",
        "seeder",
        "sprayer",
        "water_pump",
        "plow",
        "other",
      ],
      required: true,
    },
    brand: String,
    model: String,
    manufacturingYear: Number,
    horsepower: String,
    capacity: String,
    registrationOrSerialNumber: {
      type: String,
      trim: true,
    },
    ownershipDocument: {
      type: String,
      trim: true,
    },
    conditionNotes: {
      type: String,
      trim: true,
    },
    compatibleCrops: [String],
    description: String,
    pricePerHour: {
      type: Number,
      min: 0,
    },
    pricePerDay: {
      type: Number,
      min: 0,
    },
    pricePerAcre: {
      type: Number,
      min: 0,
    },
    operatorIncluded: {
      type: Boolean,
      default: false,
    },
    fuelIncluded: {
      type: Boolean,
      default: false,
    },
    deliveryAvailable: {
      type: Boolean,
      default: false,
    },
    deliveryFee: {
      type: Number,
      min: 0,
      default: 0,
    },
    province: {
      type: String,
      trim: true,
      default: "Punjab",
    },
    district: {
      type: String,
      trim: true,
      default: "Dera Ghazi Khan",
    },
    tehsil: {
      type: String,
      trim: true,
    },
    location: {
      type: String,
      required: true,
      trim: true,
    },
    locationGeo: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: {
        type: [Number],
        default: [70.6455, 30.0489],
      },
    },
    images: [String],
    status: {
      type: String,
      enum: ["available", "booked", "maintenance", "inactive"],
      default: "available",
    },
    verificationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected", "changes_requested"],
      default: "pending",
    },
    moderationReason: {
      type: String,
      trim: true,
    },
    reviewedAt: Date,
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  },
);

equipmentSchema.index({ locationGeo: "2dsphere" });

equipmentSchema.pre("save", function () {
  if (!this.equipmentCode) {
    this.equipmentCode = generateCode("EQP");
  }
});

export default mongoose.model("Equipment", equipmentSchema);
