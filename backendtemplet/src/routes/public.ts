import { Router } from "express";
import { z } from "zod";
import { Campaign } from "../models/Campaign.js";
import { CoffeeTalkEvent } from "../models/Activity.js";
import { ServiceListing } from "../models/ProtectedCenter.js";
import { endpoint } from "../utils/http.js";

export const publicRouter = Router();
const literalRegex = (value: unknown) =>
  new RegExp(
    String(value)
      .slice(0, 80)
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    "i",
  );

publicRouter.get(
  "/campaigns",
  endpoint(async (_req, res) =>
    res.json({
      campaigns: await Campaign.find({ status: { $in: ["published", "closed"] } })
        .select("-participants")
        .sort({ startsAt: -1 })
        .limit(100),
    }),
  ),
);
publicRouter.get(
  "/coffee-talk/events",
  endpoint(async (_req, res) =>
    res.json({
      events: await CoffeeTalkEvent.find({
        status: "published",
        startsAt: { $gte: new Date() },
      })
        .select("-participants -feedbackUsers")
        .sort({ startsAt: 1 })
        .limit(100),
    }),
  ),
);
publicRouter.get(
  "/services",
  endpoint(async (req, res) => {
    const filter: Record<string, unknown> = { status: "approved" };
    if (req.query.type)
      filter.type = z
        .enum(["healthcare", "psychosocial", "legal", "protection", "other"])
        .parse(req.query.type);
    if (req.query.region)
      filter["location.region"] = literalRegex(req.query.region);
    if (req.query.language)
      filter.languages = z
        .enum(["en", "am", "om", "ti"])
        .parse(req.query.language);
    const services = await ServiceListing.find(filter)
      .populate({
        path: "center",
        match: { status: "approved" },
        select: "name type locations languages verifiedAt nextReviewAt isDemo",
      })
      .limit(100);
    return res.json({ services: services.filter((service) => service.center) });
  }),
);
publicRouter.get(
  "/services/:serviceId",
  endpoint(async (req, res) => {
    const service = await ServiceListing.findOne({
      _id: req.params.serviceId,
      status: "approved",
    }).populate({
      path: "center",
      match: { status: "approved" },
      select: "name type locations languages verifiedAt nextReviewAt isDemo",
    });
    if (!service || !service.center)
      return res.status(404).json({ error: "Verified service not found" });
    return res.json({ service });
  }),
);
publicRouter.get(
  "/earlyshield/topics",
  endpoint(async (_req, res) => {
    const { Resource } = await import("../models/Resource.js");
    const topics = await Resource.find({ kind: "knowledge", status: "published" })
      .select("title language description isDemo")
      .sort({ title: 1 })
      .limit(100)
      .lean();
    return res.json({
      topics: topics.map((topic) => ({
        id: String(topic._id),
        title: topic.title,
        language: topic.language,
        summary: topic.description || "",
        isDemo: Boolean(topic.isDemo),
      })),
    });
  }),
);
