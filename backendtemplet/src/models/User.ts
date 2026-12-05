import mongoose, { Schema } from "mongoose";

export const roles = ["Admin", "User", "ProtectedCenter"] as const;
export type Role = (typeof roles)[number];

const userSchema = new Schema(
  {
    displayName: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: roles, default: "User", required: true },
    language: { type: String, enum: ["en", "am", "om", "ti"], default: "en" },
    status: {
      type: String,
      enum: ["active", "pending", "suspended"],
      default: "active",
    },
    tokenVersion: { type: Number, default: 0 },
    mfaSecret: { type: String, select: false },
    notificationPreferences: { email: { type: Boolean, default: false } },
  },
  { timestamps: true },
);

export const User = mongoose.model("User", userSchema);
