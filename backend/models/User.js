import mongoose from "mongoose";
import { generateCode, rolePrefix } from "../utils/codeGenerator.js";

const userSchema = mongoose.Schema(
  {
    userCode: {
      type: String,
      unique: true,
      sparse: true,
    },
    firebaseUid: {
      type: String,
      unique: true,
      sparse: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
    },
    phone: {
      type: String,
      trim: true,
    },
    whatsappNumber: {
      type: String,
      trim: true,
    },
    fatherOrBusinessName: {
      type: String,
      trim: true,
    },
    profilePhoto: {
      type: String,
      trim: true,
    },
    role: {
      type: String,
      enum: ["farmer", "owner", "operator", "admin"],
      default: "farmer",
    },
    province: {
      type: String,
      trim: true,
    },
    district: {
      type: String,
      trim: true,
    },
    tehsil: {
      type: String,
      trim: true,
    },
    address: {
      type: String,
      trim: true,
    },
    location: {
      type: {
        type: String,
        enum: ["Point"],
      },
      coordinates: [Number],
    },
    // KYC & Identity Documentation
    cnicNumber: {
      type: String,
      trim: true,
    },
    cnicFrontImage: {
      type: String,
      trim: true,
    },
    cnicBackImage: {
      type: String,
      trim: true,
    },
    farmDetails: {
      farmName: { type: String, trim: true },
      totalAcres: { type: Number, min: 0 },
      primaryCrops: { type: String, trim: true },
      irrigationType: { type: String, trim: true },
      farmDocumentImage: { type: String, trim: true },
    },
    ownerBusinessDetails: {
      businessName: { type: String, trim: true },
      yearsInBusiness: { type: Number, min: 0 },
      deliveryAvailable: { type: Boolean, default: false },
      deliveryRatePerKm: { type: Number, min: 0 },
      ownershipProofDocs: [String],
    },
    kycStatus: {
      type: String,
      enum: [
        "not_submitted",
        "pending",
        "approved",
        "rejected",
        "changes_requested",
      ],
      default: "not_submitted",
    },
    kycReviewNote: {
      type: String,
      trim: true,
    },
    kycSubmittedAt: Date,
    kycReviewedAt: Date,
    kycReviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    favorites: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Equipment",
      },
    ],
    preferredLanguage: {
      type: String,
      enum: ["en", "ur"],
      default: "en",
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    accountStatus: {
      type: String,
      enum: ["active", "suspended"],
      default: "active",
    },
    accountStatusReason: {
      type: String,
      trim: true,
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
    },
    lockUntil: {
      type: Date,
    },
  },
  {
    timestamps: true,
  },
);

userSchema.pre("save", function () {
  if (!this.userCode) {
    this.userCode = generateCode(rolePrefix(this.role));
  }
});

export default mongoose.model("User", userSchema);
