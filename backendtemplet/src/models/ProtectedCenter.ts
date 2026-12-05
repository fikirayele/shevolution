import mongoose, { Schema } from "mongoose";

const centerSchema = new Schema(
  {
    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 180 },
    type: {
      type: String,
      enum: [
        "ngo",
        "government",
        "women-rights",
        "healthcare",
        "legal-aid",
        "psychosocial",
        "other",
      ],
      required: true,
    },
    description: { type: String, maxlength: 3000 },
    contacts: [{ label: String, value: String }],
    locations: [{ region: String, city: String, address: String }],
    languages: [{ type: String, enum: ["en", "am", "om", "ti"] }],
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "suspended"],
      default: "pending",
    },
    verifiedAt: Date,
    nextReviewAt: Date,
    isDemo: { type: Boolean, default: false },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);
export const ProtectedCenter = mongoose.model("ProtectedCenter", centerSchema);

const serviceSchema = new Schema(
  {
    center: {
      type: Schema.Types.ObjectId,
      ref: "ProtectedCenter",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 180 },
    type: {
      type: String,
      enum: ["healthcare", "psychosocial", "legal", "protection", "other"],
      required: true,
    },
    description: { type: String, maxlength: 2000 },
    location: { region: String, city: String, address: String },
    languages: [{ type: String, enum: ["en", "am", "om", "ti"] }],
    contact: { type: String, maxlength: 200 },
    hours: { type: String, maxlength: 300 },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    verifiedAt: Date,
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);
serviceSchema.index({ status: 1, type: 1, "location.region": 1, languages: 1 });
export const ServiceListing = mongoose.model("ServiceListing", serviceSchema);
