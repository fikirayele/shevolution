import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { User, type Role } from "../models/User.js";
import { HttpError, endpoint } from "../utils/http.js";

type TokenClaims = { sub: string; role: Role; ver: number; mfa?: boolean };

export const authenticate: RequestHandler = endpoint(async (req, _res) => {
  const header = req.header("authorization");
  if (!header?.startsWith("Bearer "))
    throw new HttpError(401, "Authentication required");
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new HttpError(500, "Authentication is not configured");
  let claims: TokenClaims;
  try {
    claims = jwt.verify(header.slice(7), secret) as TokenClaims;
  } catch {
    throw new HttpError(401, "Invalid or expired access token");
  }
  const user = await User.findById(claims.sub).select(
    "role status tokenVersion",
  );
  if (
    !user ||
    user.status !== "active" ||
    user.role !== claims.role ||
    user.tokenVersion !== claims.ver
  ) {
    throw new HttpError(401, "Account is unavailable; sign in again");
  }
  if (user.role === "Admin" && !claims.mfa)
    throw new HttpError(403, "Admin multi-factor authentication required");
  req.auth = { userId: user.id, role: user.role };
});

export function allowRoles(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) return next(new HttpError(401, "Authentication required"));
    if (!roles.includes(req.auth.role))
      return next(new HttpError(403, "You do not have permission to do that"));
    next();
  };
}
