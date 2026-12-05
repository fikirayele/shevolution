import mongoose, { Schema } from "mongoose";

const progressSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    resource: { type: Schema.Types.ObjectId, ref: "Resource", required: true },
    activity: {
      type: String,
      enum: ["lesson", "quiz", "scenario"],
      required: true,
    },
    completedAt: { type: Date, default: Date.now },
    score: { type: Number, min: 0, max: 100 },
  },
  { timestamps: true },
);
progressSchema.index({ user: 1, resource: 1, activity: 1 }, { unique: true });
export const ActivityProgress = mongoose.model(
  "ActivityProgress",
  progressSchema,
);

const coinSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    activity: {
      type: String,
      enum: ["lesson", "quiz", "scenario", "coffee-talk"],
      required: true,
    },
    activityRef: { type: String, required: true },
    points: { type: Number, required: true, min: 1, max: 1000 },
  },
  { timestamps: true },
);
coinSchema.index({ user: 1, activity: 1, activityRef: 1 }, { unique: true });
export const HerCoinTransaction = mongoose.model(
  "HerCoinTransaction",
  coinSchema,
);

const coinRuleSchema = new Schema(
  {
    activity: {
      type: String,
      enum: ["lesson", "quiz", "scenario", "coffee-talk"],
      unique: true,
      required: true,
    },
    points: { type: Number, min: 1, max: 1000, required: true },
    enabled: { type: Boolean, default: true },
  },
  { timestamps: true },
);
export const HerCoinRule = mongoose.model("HerCoinRule", coinRuleSchema);

const eventSchema = new Schema(
  {
    center: {
      type: Schema.Types.ObjectId,
      ref: "ProtectedCenter",
      required: true,
      index: true,
    },
    title: { type: String, required: true, maxlength: 180 },
    topic: { type: String, required: true, maxlength: 120 },
    language: { type: String, enum: ["en", "am", "om", "ti"], default: "en" },
    startsAt: { type: Date, required: true },
    format: { type: String, enum: ["text", "video"], default: "text" },
    facilitator: { type: String, maxlength: 120 },
    questions: [{ type: String, maxlength: 500 }],
    isDemo: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["pending", "published", "closed", "rejected"],
      default: "pending",
    },
    participants: [{ type: Schema.Types.ObjectId, ref: "User" }],
    feedbackCount: { type: Number, default: 0 },
    feedbackUsers: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true },
);
export const CoffeeTalkEvent = mongoose.model("CoffeeTalkEvent", eventSchema);
