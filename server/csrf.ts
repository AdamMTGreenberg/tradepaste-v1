import { randomBytes } from "crypto";
import type { Request, Response, NextFunction } from "express";

export function generateCsrfToken(): string {
  return randomBytes(32).toString("hex");
}

export function csrfProtection(req: Request, res: Response, next: NextFunction) {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
    const token = generateCsrfToken();
    res.cookie("csrf-token", token, {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
    });
    return next();
  }

  const tokenFromCookie = req.cookies?.["csrf-token"];
  const tokenFromHeader = req.headers["x-csrf-token"];

  if (!tokenFromCookie || !tokenFromHeader) {
    return res.status(403).json({ error: "CSRF token missing" });
  }

  if (tokenFromCookie !== tokenFromHeader) {
    return res.status(403).json({ error: "CSRF token mismatch" });
  }

  next();
}
