import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { Resource } from "../models/Resource.js";
import { authenticate, allowRoles } from "../middleware/auth.js";
import { endpoint, HttpError, validate } from "../utils/http.js";

export const resourceRouter = Router();
const kinds = ["story", "course", "scenario", "knowledge"] as const;
const resourceBody = z.object({
  title: z.string().trim().min(2).max(180),
  language: z.enum(["en", "am", "om", "ti"]).default("en"),
  topic: z.string().trim().min(1).max(100),
  description: z.string().max(3000).optional(),
  content: z.record(z.string(), z.unknown()),
});
const literalRegex = (value: unknown) =>
  new RegExp(
    String(value)
      .slice(0, 80)
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    "i",
  );
function publicResource(resource: any) {
  const obj =
    typeof resource.toObject === "function" ? resource.toObject() : resource;
  const scrub = (value: any): any => {
    if (Array.isArray(value)) return value.map(scrub);
    if (!value || typeof value !== "object") return value;
    const copy = { ...value };
    delete copy.correctIndex;
    delete copy.correctAnswer;
    if (Array.isArray(copy.questions))
      copy.questions = copy.questions.map(scrub);
    for (const [key, child] of Object.entries(copy))
      if (key !== "questions") copy[key] = scrub(child);
    return copy;
  };
  return { ...obj, content: scrub(obj.content) };
}

for (const kind of kinds) {
  const path =
    kind === "story"
      ? "stories"
      : kind === "scenario"
        ? "scenarios"
        : kind === "knowledge"
          ? "knowledge"
          : "courses";
  resourceRouter.get(
    `/${path}`,
    endpoint(async (req, res) => {
      const filter: Record<string, unknown> = { kind, status: "published" };
      if (req.query.language) filter.language = String(req.query.language);
      if (req.query.topic) filter.topic = literalRegex(req.query.topic);
      const items = await Resource.find(filter)
        .sort({ publishedAt: -1 })
        .limit(100)
        .lean();
      return res.json({ items: items.map(publicResource) });
    }),
  );
}

resourceRouter.get(
  "/resources/:resourceId",
  endpoint(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.resourceId))
      throw new HttpError(400, "Invalid resource id");
    const resource = await Resource.findOne({
      _id: req.params.resourceId,
      status: "published",
    });
    if (!resource) throw new HttpError(404, "Resource not found");
    return res.json({ resource: publicResource(resource) });
  }),
);

for (const [path, kind] of [
  ["stories", "story"],
  ["courses", "course"],
  ["scenarios", "scenario"],
] as const) {
  resourceRouter.get(
    `/${path}/:id`,
    endpoint(async (req, res) => {
      if (!mongoose.isValidObjectId(req.params.id))
        throw new HttpError(400, "Invalid resource id");
      const resource = await Resource.findOne({
        _id: req.params.id,
        kind,
        status: "published",
      });
      if (!resource) throw new HttpError(404, "Published resource not found");
      return res.json({ resource: publicResource(resource) });
    }),
  );
}

resourceRouter.post(
  "/admin/resources/:kind",
  authenticate,
  allowRoles("Admin"),
  endpoint(async (req, res) => {
    const kind = validate(z.enum(kinds), req.params.kind);
    const body = validate(resourceBody, req.body);
    const resource = await Resource.create({
      ...body,
      kind,
      createdBy: req.auth!.userId,
      status: "draft",
    });
    const { AuditLog } = await import("../models/AuditLog.js");
    await AuditLog.create({
      actor: req.auth!.userId,
      action: `resource.${kind}.create`,
      targetType: "Resource",
      targetId: resource.id,
    });
    return res.status(201).json({ resource });
  }),
);

resourceRouter.patch(
  "/admin/resources/:id",
  authenticate,
  allowRoles("Admin"),
  endpoint(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id))
      throw new HttpError(400, "Invalid resource id");
    const body = validate(
      resourceBody
        .partial()
        .extend({
          status: z
            .enum(["draft", "pending", "published", "rejected", "closed"])
            .optional(),
        }),
      req.body,
    );
    const update: Record<string, unknown> = { ...body };
    if (body.status === "published") {
      update.approvedBy = req.auth!.userId;
      update.publishedAt = new Date();
    }
    const resource = await Resource.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    });
    if (!resource) throw new HttpError(404, "Resource not found");
    const { AuditLog } = await import("../models/AuditLog.js");
    await AuditLog.create({
      actor: req.auth!.userId,
      action: "resource.update",
      targetType: "Resource",
      targetId: resource.id,
    });
    return res.json({ resource });
  }),
);
