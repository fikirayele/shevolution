import mongoose, { Schema } from "mongoose";

const auditSchema = new Schema(
  {
    actor: { type: Schema.Types.ObjectId, ref: "User", required: true },
    action: { type: String, required: true },
    targetType: { type: String, required: true },
    targetId: { type: String },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);
auditSchema.index({ createdAt: -1 });
export const AuditLog = mongoose.model("AuditLog", auditSchema);
