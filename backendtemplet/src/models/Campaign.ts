import mongoose, { Schema } from "mongoose";

const campaignSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, required: true, maxlength: 3000 },
    organizer: { type: Schema.Types.ObjectId, ref: "ProtectedCenter" },
    tasks: [{ type: String, maxlength: 300 }],
    startsAt: Date,
    endsAt: Date,
    sourceUrl: { type: String, maxlength: 500 },
    status: {
      type: String,
      enum: ["draft", "pending", "published", "closed", "rejected"],
      default: "draft",
    },
    isDemo: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    participants: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true },
);
export const Campaign = mongoose.model("Campaign", campaignSchema);
