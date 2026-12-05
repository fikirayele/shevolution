import mongoose, { Schema } from "mongoose";

const resourceSchema = new Schema(
  {
    kind: {
      type: String,
      enum: ["story", "course", "scenario", "knowledge"],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    language: { type: String, enum: ["en", "am", "om", "ti"], default: "en" },
    topic: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, maxlength: 3000 },
    content: { type: Schema.Types.Mixed, required: true },
    isDemo: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["draft", "pending", "published", "rejected", "closed"],
      default: "draft",
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    publishedAt: Date,
  },
  { timestamps: true, strict: true },
);
resourceSchema.index({ kind: 1, status: 1, language: 1, topic: 1 });
export const Resource = mongoose.model("Resource", resourceSchema);
