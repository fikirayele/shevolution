import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import speakeasy from "speakeasy";
import { z } from "zod";
import { User } from "../models/User.js";
import { ProtectedCenter } from "../models/ProtectedCenter.js";
import { authenticate } from "../middleware/auth.js";
import { endpoint, HttpError, validate } from "../utils/http.js";

export const authRouter = Router();
const base = z.object({
  displayName: z.string().trim().min(2).max(100),
  email: z.string().email().max(254),
  password: z.string().min(10).max(128),
  language: z.enum(["en", "am", "om", "ti"]).default("en"),
});
const centerFields = z.object({
  name: z.string().trim().min(2).max(180),
  type: z.enum([
    "ngo",
    "government",
    "women-rights",
    "healthcare",
    "legal-aid",
    "psychosocial",
    "other",
  ]),
  description: z.string().max(3000).optional(),
  contacts: z
    .array(z.object({ label: z.string().max(50), value: z.string().max(200) }))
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
});

function issueToken(
  user: { id: string; role: string; tokenVersion: number },
  mfa = false,
) {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32)
    throw new HttpError(500, "JWT_SECRET must contain at least 32 characters");
  return jwt.sign({ role: user.role, ver: user.tokenVersion, mfa }, secret, {
    subject: user.id,
    expiresIn: (process.env.JWT_EXPIRES_IN || "1h") as SignOptions["expiresIn"],
  });
}

authRouter.post(
  "/register",
  endpoint(async (req, res) => {
    const body = validate(
      base.extend({
        role: z.enum(["User", "ProtectedCenter"]).default("User"),
        organization: centerFields.optional(),
      }),
      req.body,
    );
    if (body.role === "ProtectedCenter" && !body.organization)
      throw new HttpError(
        400,
        "Organization details are required for Protected Center registration",
      );
    if (body.role === "User" && body.organization)
      throw new HttpError(
        400,
        "Organization details require a Protected Center account",
      );
    if (await User.exists({ email: body.email.toLowerCase() }))
      throw new HttpError(409, "An account with this email already exists");
    const user = await User.create({
      displayName: body.displayName,
      email: body.email,
      passwordHash: await bcrypt.hash(body.password, 12),
      role: body.role,
      language: body.language,
      status: body.role === "ProtectedCenter" ? "pending" : "active",
    });
    if (body.organization)
      await ProtectedCenter.create({
        ...body.organization,
        owner: user._id,
        status: "pending",
      });
    return res
      .status(201)
      .json({
        message:
          body.role === "ProtectedCenter"
            ? "Application submitted for Admin review"
            : "Account created",
        user: {
          id: user.id,
          displayName: user.displayName,
          role: user.role,
          status: user.status,
        },
      });
  }),
);

authRouter.post(
  "/bootstrap-admin",
  endpoint(async (req, res) => {
    const body = validate(
      z.object({
        bootstrapToken: z.string().min(1),
        displayName: z.string().trim().min(2).max(100),
        email: z.string().email(),
        password: z.string().min(12).max(128),
        mfaSecret: z.string().regex(/^[A-Z2-7]{16,64}$/),
        otp: z.string().regex(/^\d{6}$/),
      }),
      req.body,
    );
    if (
      !process.env.ADMIN_BOOTSTRAP_TOKEN ||
      body.bootstrapToken !== process.env.ADMIN_BOOTSTRAP_TOKEN
    )
      throw new HttpError(403, "Admin bootstrap is not authorized");
    if (await User.exists({ role: "Admin" }))
      throw new HttpError(
        409,
        "An Admin account already exists; bootstrap is closed",
      );
    if (
      !speakeasy.totp.verify({
        secret: body.mfaSecret,
        encoding: "base32",
        token: body.otp,
        window: 1,
      })
    )
      throw new HttpError(401, "Invalid multi-factor code");
    const user = await User.create({
      displayName: body.displayName,
      email: body.email,
      passwordHash: await bcrypt.hash(body.password, 12),
      role: "Admin",
      status: "active",
      mfaSecret: body.mfaSecret,
    });
    return res
      .status(201)
      .json({
        token: issueToken(user, true),
        user: { id: user.id, displayName: user.displayName, role: user.role },
      });
  }),
);

authRouter.post(
  "/login",
  endpoint(async (req, res) => {
    const body = validate(
      z.object({
        email: z.string().email(),
        password: z.string().min(1).max(128),
        otp: z
          .string()
          .regex(/^\d{6}$/)
          .optional(),
      }),
      req.body,
    );
    const user = await User.findOne({ email: body.email.toLowerCase() }).select(
      "+passwordHash +mfaSecret",
    );
    if (!user || !(await bcrypt.compare(body.password, user.passwordHash)))
      throw new HttpError(401, "Email or password is incorrect");
    if (user.status !== "active")
      throw new HttpError(403, "Account is pending approval or suspended");
    if (
      user.role === "Admin" &&
      (!body.otp ||
        !user.mfaSecret ||
        !speakeasy.totp.verify({
          secret: user.mfaSecret,
          encoding: "base32",
          token: body.otp,
          window: 1,
        }))
    )
      throw new HttpError(401, "A valid Admin multi-factor code is required");
    return res.json({
      token: issueToken(user, user.role === "Admin"),
      user: {
        id: user.id,
        displayName: user.displayName,
        role: user.role,
        language: user.language,
      },
    });
  }),
);

authRouter.post(
  "/logout",
  authenticate,
  endpoint(async (req, res) => {
    await User.updateOne(
      { _id: req.auth!.userId },
      { $inc: { tokenVersion: 1 } },
    );
    return res.json({ message: "Signed out" });
  }),
);

authRouter.get(
  "/me",
  authenticate,
  endpoint(async (req, res) => {
    const user = await User.findById(req.auth!.userId).select(
      "displayName email role language status notificationPreferences createdAt",
    );
    return res.json({ user });
  }),
);
