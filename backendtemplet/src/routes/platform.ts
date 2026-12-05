import { Router, type Request } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { authenticate, allowRoles } from "../middleware/auth.js";
import { User } from "../models/User.js";
import { ProtectedCenter, ServiceListing } from "../models/ProtectedCenter.js";
import { Campaign } from "../models/Campaign.js";
import {
  ActivityProgress,
  CoffeeTalkEvent,
  HerCoinRule,
  HerCoinTransaction,
} from "../models/Activity.js";
import { Resource } from "../models/Resource.js";
import { AuditLog } from "../models/AuditLog.js";
import { endpoint, HttpError, validate } from "../utils/http.js";

export const platformRouter = Router();
platformRouter.use(authenticate);
const rewardRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

const idOr400 = (id: string) => {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, "Invalid id");
  return id;
};
const getParam = (req: Request, key: string): string => {
  const value = req.params[key];
  if (typeof value !== "string" || !value)
    throw new HttpError(400, `Invalid ${key}`);
  return value;
};
const audit = (
  actor: string,
  action: string,
  targetType: string,
  targetId?: string,
) => AuditLog.create({ actor, action, targetType, targetId });
const awardPoints = async (
  user: string,
  activity: "lesson" | "quiz" | "scenario" | "coffee-talk",
  ref: string,
) => {
  const defaults = { lesson: 5, quiz: 10, scenario: 10, "coffee-talk": 5 };
  const rule = await HerCoinRule.findOne({ activity });
  if (rule?.enabled === false) return null;
  try {
    return await HerCoinTransaction.create({
      user,
      activity,
      activityRef: ref,
      points: rule?.points ?? defaults[activity],
    });
  } catch (error: any) {
    if (error?.code === 11000) return null;
    throw error;
  }
};

platformRouter.patch(
  "/users/me",
  allowRoles("User"),
  endpoint(async (req, res) => {
    const body = validate(
      z.object({
        displayName: z.string().trim().min(2).max(100).optional(),
        language: z.enum(["en", "am", "om", "ti"]).optional(),
        notificationPreferences: z.object({ email: z.boolean() }).optional(),
      }),
      req.body,
    );
    const user = await User.findByIdAndUpdate(req.auth!.userId, body, {
      new: true,
      runValidators: true,
    }).select("displayName email role language notificationPreferences");
    return res.json({ user });
  }),
);

platformRouter.get(
  "/users/me/progress",
  allowRoles("User"),
  endpoint(async (req, res) => {
    const progress = await ActivityProgress.find({ user: req.auth!.userId })
      .populate("resource", "title kind topic language")
      .sort({ completedAt: -1 });
    return res.json({ progress });
  }),
);

platformRouter.get(
  "/users/me/hercoins",
  allowRoles("User"),
  rewardRateLimit,
  endpoint(async (req, res) => {
    const [history, total] = await Promise.all([
      HerCoinTransaction.find({ user: req.auth!.userId })
        .sort({ createdAt: -1 })
        .limit(100),
      HerCoinTransaction.aggregate([
        { $match: { user: new mongoose.Types.ObjectId(req.auth!.userId) } },
        { $group: { _id: null, balance: { $sum: "$points" } } },
      ]),
    ]);
    return res.json({ balance: total[0]?.balance ?? 0, history });
  }),
);

platformRouter.post(
  "/lessons/:lessonId/complete",
  allowRoles("User"),
  rewardRateLimit,
  endpoint(async (req, res) => {
    const id = idOr400(getParam(req, "lessonId"));
    const resource = await Resource.findOne({
      _id: id,
      kind: "course",
      status: "published",
    });
    if (!resource) throw new HttpError(404, "Published course not found");
    const [progress] = await ActivityProgress.create([
      { user: req.auth!.userId, resource: id, activity: "lesson" },
    ]).catch(async (error: any) => {
      if (error?.code === 11000)
        return [
          await ActivityProgress.findOne({
            user: req.auth!.userId,
            resource: id,
            activity: "lesson",
          }),
        ];
      throw error;
    });
    if (progress) await awardPoints(req.auth!.userId, "lesson", id);
    return res.status(201).json({ progress, message: "Completion recorded" });
  }),
);

platformRouter.post(
  "/quizzes/:quizId/submit",
  allowRoles("User"),
  rewardRateLimit,
  endpoint(async (req, res) => {
    const id = idOr400(getParam(req, "quizId"));
    const body = validate(
      z.object({ answers: z.array(z.number().int().min(0)).min(1).max(100) }),
      req.body,
    );
    const resource = await Resource.findOne({
      _id: id,
      kind: "course",
      status: "published",
    });
    if (!resource) throw new HttpError(404, "Published quiz not found");
    const questions = (resource.content as any)?.questions;
    if (!Array.isArray(questions) || !questions.length)
      throw new HttpError(422, "This course has no configured quiz");
    const score = Math.round(
      (questions.reduce(
        (n: number, q: any, i: number) =>
          n + (body.answers[i] === q.correctIndex ? 1 : 0),
        0,
      ) /
        questions.length) *
        100,
    );
    const [progress] = await ActivityProgress.create([
      { user: req.auth!.userId, resource: id, activity: "quiz", score },
    ]).catch(async (error: any) => {
      if (error?.code === 11000)
        return [
          await ActivityProgress.findOne({
            user: req.auth!.userId,
            resource: id,
            activity: "quiz",
          }),
        ];
      throw error;
    });
    if (score >= 70) await awardPoints(req.auth!.userId, "quiz", id);
    return res.json({
      score,
      passed: score >= 70,
      explanations: questions.map((q: any) => q.explanation ?? null),
      progress,
    });
  }),
);

platformRouter.post(
  "/scenarios/:scenarioId/attempts",
  allowRoles("User"),
  rewardRateLimit,
  endpoint(async (req, res) => {
    const id = idOr400(getParam(req, "scenarioId"));
    const body = validate(
      z.object({ choices: z.array(z.number().int().min(0)).min(1).max(100) }),
      req.body,
    );
    const resource = await Resource.findOne({
      _id: id,
      kind: "scenario",
      status: "published",
    });
    if (!resource) throw new HttpError(404, "Published scenario not found");
    const steps = (resource.content as any)?.steps;
    if (
      !Array.isArray(steps) ||
      body.choices.some((choice, i) => !steps[i]?.options?.[choice])
    )
      throw new HttpError(400, "One or more choices are invalid");
    const progress = await ActivityProgress.findOneAndUpdate(
      { user: req.auth!.userId, resource: id, activity: "scenario" },
      {
        $setOnInsert: {
          user: req.auth!.userId,
          resource: id,
          activity: "scenario",
          completedAt: new Date(),
        },
      },
      { upsert: true, new: true },
    );
    await awardPoints(req.auth!.userId, "scenario", id);
    const feedback = body.choices.map(
      (choice, i) => steps[i].options[choice].feedback ?? null,
    );
    return res.json({
      progress,
      feedback,
      summary: (resource.content as any).summary ?? null,
    });
  }),
);

platformRouter.get(
  "/campaigns",
  endpoint(async (_req, res) =>
    res.json({
      campaigns: await Campaign.find({ status: "published" })
        .select("-participants")
        .sort({ startsAt: 1 })
        .limit(100),
    }),
  ),
);
platformRouter.post(
  "/campaigns/:campaignId/join",
  allowRoles("User"),
  endpoint(async (req, res) => {
    const campaign = await Campaign.findOneAndUpdate(
      {
        _id: idOr400(getParam(req, "campaignId")),
        status: "published",
        participants: { $ne: req.auth!.userId },
      },
      { $addToSet: { participants: req.auth!.userId } },
      { new: true },
    ).select("title participants");
    if (!campaign)
      throw new HttpError(404, "Campaign not found or already joined");
    return res.json({
      message: "Joined campaign",
      participantCount: campaign.participants.length,
    });
  }),
);

platformRouter.get(
  "/services",
  endpoint(async (req, res) => {
    const filter: Record<string, unknown> = { status: "approved" };
    if (req.query.type) filter.type = String(req.query.type);
    if (req.query.region)
      filter["location.region"] = new RegExp(
        String(req.query.region).slice(0, 80),
        "i",
      );
    if (req.query.language) filter.languages = String(req.query.language);
    return res.json({
      services: await ServiceListing.find(filter)
        .populate({
          path: "center",
          match: { status: "approved" },
          select: "name type locations languages verifiedAt nextReviewAt",
        })
        .limit(100),
    });
  }),
);
platformRouter.get(
  "/services/:serviceId",
  endpoint(async (req, res) => {
    const service = await ServiceListing.findOne({
      _id: idOr400(getParam(req, "serviceId")),
      status: "approved",
    }).populate({
      path: "center",
      match: { status: "approved" },
      select: "name type locations languages verifiedAt nextReviewAt",
    });
    if (!service || !service.center)
      throw new HttpError(404, "Verified service not found");
    return res.json({ service });
  }),
);

platformRouter.get(
  "/protected-centers/me",
  allowRoles("ProtectedCenter"),
  endpoint(async (req, res) => {
    const center = await ProtectedCenter.findOne({ owner: req.auth!.userId });
    return res.json({ center });
  }),
);
platformRouter.patch(
  "/protected-centers/me",
  allowRoles("ProtectedCenter"),
  endpoint(async (req, res) => {
    const body = validate(
      z.object({
        name: z.string().trim().min(2).max(180).optional(),
        description: z.string().max(3000).optional(),
        contacts: z
          .array(
            z.object({ label: z.string().max(50), value: z.string().max(200) }),
          )
          .max(10)
          .optional(),
        locations: z
          .array(
            z.object({
              region: z.string().max(100),
              city: z.string().max(100),
              address: z.string().max(200).optional(),
            }),
          )
          .max(10)
          .optional(),
        languages: z
          .array(z.enum(["en", "am", "om", "ti"]))
          .max(4)
          .optional(),
      }),
      req.body,
    );
    const center = await ProtectedCenter.findOneAndUpdate(
      { owner: req.auth!.userId },
      { $set: { ...body, status: "pending" } },
      { new: true, runValidators: true },
    );
    if (!center) throw new HttpError(404, "Protected Center profile not found");
    return res.json({
      center,
      message: "Profile changes submitted for review",
    });
  }),
);

const serviceBody = z.object({
  name: z.string().trim().min(2).max(180),
  type: z.enum(["healthcare", "psychosocial", "legal", "protection", "other"]),
  description: z.string().max(2000).optional(),
  location: z.object({
    region: z.string().max(100),
    city: z.string().max(100),
    address: z.string().max(200).optional(),
  }),
  languages: z.array(z.enum(["en", "am", "om", "ti"])).max(4),
  contact: z.string().max(200).optional(),
  hours: z.string().max(300).optional(),
});
platformRouter.post(
  "/protected-centers/me/services",
  allowRoles("ProtectedCenter"),
  endpoint(async (req, res) => {
    const body = validate(serviceBody, req.body);
    const center = await ProtectedCenter.findOne({
      owner: req.auth!.userId,
      status: "approved",
    });
    if (!center)
      throw new HttpError(403, "Protected Center must be approved first");
    return res
      .status(201)
      .json({
        service: await ServiceListing.create({
          ...body,
          center: center._id,
          status: "pending",
        }),
      });
  }),
);
platformRouter.get(
  "/protected-centers/me/services",
  allowRoles("ProtectedCenter"),
  endpoint(async (req, res) => {
    const center = await ProtectedCenter.findOne({ owner: req.auth!.userId });
    if (!center) throw new HttpError(404, "Protected Center profile not found");
    return res.json({
      services: await ServiceListing.find({ center: center._id }).sort({
        createdAt: -1,
      }),
    });
  }),
);
platformRouter.patch(
  "/protected-centers/me/services/:serviceId",
  allowRoles("ProtectedCenter"),
  endpoint(async (req, res) => {
    const body = validate(serviceBody.partial(), req.body);
    const center = await ProtectedCenter.findOne({ owner: req.auth!.userId });
    if (!center) throw new HttpError(404, "Protected Center profile not found");
    const service = await ServiceListing.findOneAndUpdate(
      { _id: idOr400(getParam(req, "serviceId")), center: center._id },
      { $set: { ...body, status: "pending" } },
      { new: true, runValidators: true },
    );
    if (!service) throw new HttpError(404, "Service listing not found");
    return res.json({
      service,
      message: "Service changes submitted for review",
    });
  }),
);

platformRouter.post(
  "/coffee-talk/events",
  allowRoles("ProtectedCenter"),
  endpoint(async (req, res) => {
    const body = validate(
      z.object({
        title: z.string().trim().min(2).max(180),
        topic: z.string().trim().min(2).max(120),
        language: z.enum(["en", "am", "om", "ti"]),
        startsAt: z.coerce.date(),
        format: z.enum(["text", "video"]).default("text"),
        facilitator: z.string().max(120).optional(),
        questions: z.array(z.string().max(500)).max(20).optional(),
      }),
      req.body,
    );
    const center = await ProtectedCenter.findOne({
      owner: req.auth!.userId,
      status: "approved",
    });
    if (!center)
      throw new HttpError(403, "Protected Center must be approved first");
    return res
      .status(201)
      .json({
        event: await CoffeeTalkEvent.create({
          ...body,
          center: center._id,
          status: "pending",
        }),
        message: "Event submitted for Admin approval",
      });
  }),
);
platformRouter.patch(
  "/coffee-talk/events/:eventId",
  allowRoles("ProtectedCenter"),
  endpoint(async (req, res) => {
    const body = validate(
      z.object({
        title: z.string().trim().min(2).max(180).optional(),
        topic: z.string().trim().min(2).max(120).optional(),
        language: z.enum(["en", "am", "om", "ti"]).optional(),
        startsAt: z.coerce.date().optional(),
        format: z.enum(["text", "video"]).optional(),
        facilitator: z.string().max(120).optional(),
        questions: z.array(z.string().max(500)).max(20).optional(),
        close: z.boolean().default(false),
      }),
      req.body,
    );
    const center = await ProtectedCenter.findOne({ owner: req.auth!.userId });
    if (!center) throw new HttpError(404, "Protected Center profile not found");
    const { close, ...changes } = body;
    const event = await CoffeeTalkEvent.findOneAndUpdate(
      { _id: idOr400(getParam(req, "eventId")), center: center._id },
      { $set: { ...changes, status: close ? "closed" : "pending" } },
      { new: true, runValidators: true },
    );
    if (!event) throw new HttpError(404, "Coffee Talk event not found");
    return res.json({
      event,
      message: close
        ? "Event closed"
        : "Event changes submitted for Admin approval",
    });
  }),
);
platformRouter.get(
  "/coffee-talk/events",
  endpoint(async (_req, res) =>
    res.json({
      events: await CoffeeTalkEvent.find({
        status: "published",
        startsAt: { $gte: new Date() },
      })
        .select("-participants")
        .sort({ startsAt: 1 })
        .limit(100),
    }),
  ),
);
platformRouter.post(
  "/coffee-talk/events/:eventId/join",
  allowRoles("User"),
  endpoint(async (req, res) => {
    const event = await CoffeeTalkEvent.findOneAndUpdate(
      {
        _id: idOr400(getParam(req, "eventId")),
        status: "published",
        participants: { $ne: req.auth!.userId },
      },
      { $addToSet: { participants: req.auth!.userId } },
      { new: true },
    ).select("title participants");
    if (!event) throw new HttpError(404, "Event not found or already joined");
    return res.json({
      message: "Joined event",
      participantCount: event.participants.length,
    });
  }),
);
platformRouter.post(
  "/coffee-talk/events/:eventId/feedback",
  allowRoles("User"),
  rewardRateLimit,
  endpoint(async (req, res) => {
    const body = validate(
      z.object({ rating: z.number().int().min(1).max(5).optional() }),
      req.body,
    );
    const event = await CoffeeTalkEvent.findOneAndUpdate(
      {
        _id: idOr400(getParam(req, "eventId")),
        status: "published",
        participants: req.auth!.userId,
        feedbackUsers: { $ne: req.auth!.userId },
      },
      {
        $inc: { feedbackCount: 1 },
        $addToSet: { feedbackUsers: req.auth!.userId },
      },
      { new: true },
    );
    if (!event) throw new HttpError(404, "Registered event not found");
    await awardPoints(req.auth!.userId, "coffee-talk", event.id);
    return res.json({ message: "Feedback received", rating: body.rating });
  }),
);

platformRouter.get(
  "/admin/dashboard",
  allowRoles("Admin"),
  endpoint(async (_req, res) => {
    const [users, centers, resources, campaigns, events] = await Promise.all([
      User.countDocuments({ role: "User" }),
      ProtectedCenter.countDocuments({ status: "pending" }),
      Resource.countDocuments({ status: "published" }),
      Campaign.countDocuments({ status: "published" }),
      CoffeeTalkEvent.countDocuments({ status: "published" }),
    ]);
    return res.json({
      users,
      pendingCenters: centers,
      publishedResources: resources,
      publishedCampaigns: campaigns,
      publishedCoffeeTalkEvents: events,
    });
  }),
);
platformRouter.get(
  "/admin/users",
  allowRoles("Admin"),
  endpoint(async (req, res) => {
    const page = Math.max(1, Math.min(1000, Number(req.query.page) || 1));
    const users = await User.find({
      role: { $in: ["User", "ProtectedCenter"] },
    })
      .select("displayName email role status language createdAt")
      .sort({ createdAt: -1 })
      .skip((page - 1) * 50)
      .limit(50);
    return res.json({ users, page });
  }),
);
platformRouter.patch(
  "/admin/users/:id/status",
  allowRoles("Admin"),
  endpoint(async (req, res) => {
    const body = validate(
      z.object({ status: z.enum(["active", "suspended"]) }),
      req.body,
    );
    const user = await User.findOneAndUpdate(
      {
        _id: idOr400(getParam(req, "id")),
        role: { $in: ["User", "ProtectedCenter"] },
      },
      { $set: { status: body.status }, $inc: { tokenVersion: 1 } },
      { new: true },
    ).select("displayName email role status");
    if (!user) throw new HttpError(404, "Account not found");
    await audit(req.auth!.userId, `user.${body.status}`, "User", user.id);
    return res.json({ user });
  }),
);
platformRouter.get(
  "/admin/review-queue",
  allowRoles("Admin"),
  endpoint(async (_req, res) => {
    const [centers, services, campaigns, events, resources] = await Promise.all(
      [
        ProtectedCenter.find({ status: "pending" }).select(
          "name type createdAt",
        ),
        ServiceListing.find({ status: "pending" }).select(
          "name type center createdAt",
        ),
        Campaign.find({ status: "pending" }).select(
          "title organizer createdAt",
        ),
        CoffeeTalkEvent.find({ status: "pending" }).select(
          "title center startsAt createdAt",
        ),
        Resource.find({ status: { $in: ["draft", "pending"] } }).select(
          "title kind topic createdAt",
        ),
      ],
    );
    return res.json({ centers, services, campaigns, events, resources });
  }),
);
platformRouter.get(
  "/admin/protected-centers",
  allowRoles("Admin"),
  endpoint(async (req, res) => {
    const status = validate(
      z.enum(["pending", "approved", "rejected", "suspended"]),
      req.query.status ?? "pending",
    );
    return res.json({
      centers: await ProtectedCenter.find({ status })
        .populate("owner", "displayName email status")
        .sort({ createdAt: -1 })
        .limit(100),
    });
  }),
);
platformRouter.patch(
  "/admin/protected-centers/:id/status",
  allowRoles("Admin"),
  endpoint(async (req, res) => {
    const body = validate(
      z.object({
        status: z.enum(["approved", "rejected", "suspended"]),
        nextReviewAt: z.coerce.date().optional(),
      }),
      req.body,
    );
    const center = await ProtectedCenter.findByIdAndUpdate(
      idOr400(getParam(req, "id")),
      {
        ...body,
        reviewedBy: req.auth!.userId,
        ...(body.status === "approved" ? { verifiedAt: new Date() } : {}),
      },
      { new: true },
    );
    if (!center) throw new HttpError(404, "Protected Center not found");
    await User.updateOne(
      { _id: center.owner },
      {
        status:
          body.status === "approved"
            ? "active"
            : body.status === "rejected"
              ? "suspended"
              : body.status,
      },
    );
    await audit(
      req.auth!.userId,
      `center.${body.status}`,
      "ProtectedCenter",
      center.id,
    );
    return res.json({ center });
  }),
);

platformRouter.patch(
  "/admin/review/:type/:id",
  allowRoles("Admin"),
  endpoint(async (req, res) => {
    const status = validate(
      z.enum(["published", "approved", "rejected", "closed"]),
      req.body.status,
    );
    const configs: Record<string, { model: any; publishStatus: string }> = {
      resource: { model: Resource, publishStatus: "published" },
      campaign: { model: Campaign, publishStatus: "published" },
      event: { model: CoffeeTalkEvent, publishStatus: "published" },
      service: { model: ServiceListing, publishStatus: "approved" },
    };
    const type = getParam(req, "type");
    const config = configs[type];
    if (!config) throw new HttpError(400, "Unsupported review type");
    const finalStatus = status === "approved" ? config.publishStatus : status;
    const item = await config.model.findByIdAndUpdate(
      idOr400(getParam(req, "id")),
      {
        status: finalStatus,
        ...(finalStatus === config.publishStatus
          ? {
              approvedBy: req.auth!.userId,
              verifiedAt: new Date(),
              publishedAt: new Date(),
            }
          : {}),
      },
      { new: true },
    );
    if (!item) throw new HttpError(404, "Item not found");
    await audit(req.auth!.userId, `${type}.${finalStatus}`, type, item.id);
    return res.json({ item });
  }),
);

platformRouter.post(
  "/admin/campaigns",
  allowRoles("Admin"),
  endpoint(async (req, res) => {
    const body = validate(
      z.object({
        title: z.string().trim().min(2).max(180),
        description: z.string().min(1).max(3000),
        tasks: z.array(z.string().max(300)).max(30).default([]),
        startsAt: z.coerce.date().optional(),
        endsAt: z.coerce.date().optional(),
      }),
      req.body,
    );
    const campaign = await Campaign.create({
      ...body,
      createdBy: req.auth!.userId,
      status: "draft",
    });
    await audit(req.auth!.userId, "campaign.create", "Campaign", campaign.id);
    return res.status(201).json({ campaign });
  }),
);

platformRouter.post(
  "/protected-centers/me/campaigns",
  allowRoles("ProtectedCenter"),
  endpoint(async (req, res) => {
    const body = validate(
      z.object({
        title: z.string().trim().min(2).max(180),
        description: z.string().min(1).max(3000),
        tasks: z.array(z.string().max(300)).max(30).default([]),
        startsAt: z.coerce.date().optional(),
        endsAt: z.coerce.date().optional(),
      }),
      req.body,
    );
    const center = await ProtectedCenter.findOne({
      owner: req.auth!.userId,
      status: "approved",
    });
    if (!center)
      throw new HttpError(403, "Protected Center must be approved first");
    const campaign = await Campaign.create({
      ...body,
      organizer: center._id,
      createdBy: req.auth!.userId,
      status: "pending",
    });
    return res
      .status(201)
      .json({ campaign, message: "Campaign submitted for Admin approval" });
  }),
);

platformRouter.get(
  "/protected-centers/me/events",
  allowRoles("ProtectedCenter"),
  endpoint(async (req, res) => {
    const center = await ProtectedCenter.findOne({ owner: req.auth!.userId });
    if (!center) throw new HttpError(404, "Protected Center profile not found");
    const events = await CoffeeTalkEvent.find({ center: center._id })
      .select("title topic startsAt format status feedbackCount participants")
      .lean();
    return res.json({
      events: events.map(({ participants, ...event }) => ({
        ...event,
        attendanceCount: participants.length,
      })),
    });
  }),
);

platformRouter.get(
  "/admin/hercoins/rules",
  allowRoles("Admin"),
  endpoint(async (_req, res) => {
    const rules = await HerCoinRule.find().sort({ activity: 1 });
    return res.json({ rules });
  }),
);
platformRouter.put(
  "/admin/hercoins/rules/:activity",
  allowRoles("Admin"),
  endpoint(async (req, res) => {
    const activity = validate(
      z.enum(["lesson", "quiz", "scenario", "coffee-talk"]),
      req.params.activity,
    );
    const body = validate(
      z.object({
        points: z.number().int().min(1).max(1000),
        enabled: z.boolean().default(true),
      }),
      req.body,
    );
    const rule = await HerCoinRule.findOneAndUpdate(
      { activity },
      { ...body, activity },
      { upsert: true, new: true, runValidators: true },
    );
    await audit(
      req.auth!.userId,
      "hercoins.rule.update",
      "HerCoinRule",
      activity,
    );
    return res.json({ rule });
  }),
);

platformRouter.get(
  "/admin/audit-log",
  allowRoles("Admin"),
  endpoint(async (req, res) => {
    const page = Math.max(1, Math.min(1000, Number(req.query.page) || 1));
    return res.json({
      entries: await AuditLog.find()
        .populate("actor", "displayName email")
        .sort({ createdAt: -1 })
        .skip((page - 1) * 50)
        .limit(50),
    });
  }),
);
