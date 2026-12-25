import mongoose from "mongoose";

const bookingSchema = mongoose.Schema(
  {
    bookingNumber: {
      type: String,
      unique: true,
    },
    bookingType: {
      type: String,
      enum: ["equipment", "operator"],
      default: "equipment",
    },
    farmer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: function () {
        return this.bookingType !== "operator";
      },
    },
    equipment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Equipment",
      required: function () {
        return this.bookingType !== "operator";
      },
    },
    operator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Operator",
    },
    operatorServiceId: {
      type: mongoose.Schema.Types.ObjectId,
    },
    requestedMachineryType: {
      type: String,
      trim: true,
      lowercase: true,
    },
    requestedServiceCode: {
      type: String,
      trim: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    rentalUnit: {
      type: String,
      enum: ["hour", "day", "acre"],
      default: "day",
    },
    quantity: {
      type: Number,
      min: 1,
      default: 1,
    },
    acres: {
      type: Number,
      min: 0,
    },
    fieldLocation: {
      type: String,
      required: true,
      trim: true,
    },
    operatorIncluded: {
      type: Boolean,
      default: false,
    },
    fuelIncluded: {
      type: Boolean,
      default: false,
    },
    priceBreakdown: {
      rental: { type: Number, default: 0 },
      operator: { type: Number, default: 0 },
      platformFee: { type: Number, default: 0 },
      ownerPayable: { type: Number, default: 0 },
      operatorPayable: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: [
        "pending",
        "accepted",
        "rejected",
        "in_progress",
        "completed",
        "cancelled",
        "expired",
        "disputed",
      ],
      default: "pending",
    },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "pending", "paid", "refunded"],
      default: "unpaid",
    },
    ownerPaymentStatus: {
      type: String,
      enum: ["unpaid", "pending", "paid", "not_applicable"],
      default: "unpaid",
    },
    operatorPaymentStatus: {
      type: String,
      enum: ["unpaid", "pending", "paid", "not_applicable"],
      default: "not_applicable",
    },
    cancellationReason: {
      type: String,
      trim: true,
    },
    beforePhotos: [String],
    afterPhotos: [String],
    statusHistory: [
      {
        status: String,
        changedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        reason: String,
        changedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    completedAt: Date,
  },
  {
    timestamps: true,
  },
);

bookingSchema.index({ equipment: 1, status: 1, startDate: 1, endDate: 1 });
bookingSchema.index({ farmer: 1, createdAt: -1 });

export default mongoose.model("Booking", bookingSchema);
