import mongoose from "mongoose";
import { generateCode } from "../utils/codeGenerator.js";

const machineryServiceSchema = mongoose.Schema(
  {
    serviceCode: {
      type: String,
      trim: true,
    },
    machineryType: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    machineTitle: {
      type: String,
      trim: true,
    },
    experienceYears: {
      type: Number,
      min: 0,
      default: 0,
    },
    pricePerDay: {
      type: Number,
      min: 0,
    },
    pricePerHour: {
      type: Number,
      min: 0,
    },
    pricePerAcre: {
      type: Number,
      min: 0,
    },
    serviceArea: {
      type: String,
      trim: true,
    },
    certificateNumber: {
      type: String,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    images: [
      {
        type: String,
        trim: true,
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
    verificationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected", "changes_requested"],
      default: "pending",
    },
    verificationNote: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  },
);

const operatorSchema = mongoose.Schema(
  {
    operatorCode: {
      type: String,
      unique: true,
      sparse: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    skills: [
      {
        type: String,
      },
    ],
    machineryTypes: [
      {
        type: String,
      },
    ],
    machineryServices: [machineryServiceSchema],
    languages: [
      {
        type: String,
      },
    ],
    bio: {
      type: String,
      trim: true,
    },
    experienceYears: {
      type: Number,
      min: 0,
      default: 0,
    },
    cnicNumber: {
      type: String,
      trim: true,
    },
    licenseNumber: {
      type: String,
      trim: true,
    },
    licenseImage: {
      type: String,
      trim: true,
    },
    experienceCertificateImage: {
      type: String,
      trim: true,
    },
    emergencyContact: {
      type: String,
      trim: true,
    },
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
    serviceArea: {
      type: String,
      required: true,
      trim: true,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    verificationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected", "changes_requested"],
      default: "pending",
    },
    verificationNote: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  },
);

operatorSchema.pre("save", function () {
  if (!this.operatorCode) {
    this.operatorCode = generateCode("OPR");
  }
});

export default mongoose.model("Operator", operatorSchema);
