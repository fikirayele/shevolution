import type { Request, Response, NextFunction, RequestHandler } from "express";
import { ZodError, type ZodType } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function validate<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    const detail = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new HttpError(400, detail || "Invalid request");
  }
  return result.data;
}

export const endpoint =
  (
    handler: (req: Request, res: Response) => Promise<unknown>,
  ): RequestHandler =>
  (req, res, next) => {
    void handler(req, res).catch(next);
  };

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (error instanceof ZodError)
    return res.status(400).json({ error: "Invalid request" });
  const status = error instanceof HttpError ? error.status : 500;
  if (status >= 500) console.error(error);
  const message =
    error instanceof Error ? error.message : "Internal server error";
  return res
    .status(status)
    .json({ error: status >= 500 ? "Internal server error" : message });
}

export const asyncRoute = endpoint;
