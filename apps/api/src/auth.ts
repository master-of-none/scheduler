import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { pool } from "./db.js";

const jwtSecret = () => process.env.JWT_SECRET ?? "dev-only-change-me";

export type AuthRequest = Request & { userId?: string };

export async function bootstrapUser() {
  const email = process.env.BOOTSTRAP_EMAIL;
  const password = process.env.BOOTSTRAP_PASSWORD;
  if (!email || !password) return;

  const existing = await pool.query("select id from users where email = $1", [email]);
  if (existing.rowCount) return;

  const passwordHash = await bcrypt.hash(password, 12);
  await pool.query("insert into users (email, password_hash) values ($1, $2)", [email, passwordHash]);
  console.log(`Bootstrapped user ${email}`);
}

export async function login(email: string, password: string) {
  const result = await pool.query("select id, password_hash from users where email = $1", [email]);
  if (!result.rowCount) return null;

  const user = result.rows[0];
  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return null;

  const accessToken = jwt.sign({ sub: user.id }, jwtSecret(), { expiresIn: "30m" });
  const refreshToken = randomUUID();
  const refreshTokenHash = await bcrypt.hash(refreshToken, 12);
  await pool.query(
    "insert into sessions (user_id, refresh_token_hash, expires_at) values ($1, $2, now() + interval '30 days')",
    [user.id, refreshTokenHash]
  );

  return { accessToken, refreshToken };
}

export async function refreshAccessToken(refreshToken: string) {
  const result = await pool.query(
    `select sessions.id, sessions.refresh_token_hash, users.id as user_id
     from sessions
     join users on users.id = sessions.user_id
     where sessions.expires_at > now()`
  );

  for (const row of result.rows) {
    if (await bcrypt.compare(refreshToken, row.refresh_token_hash)) {
      return jwt.sign({ sub: row.user_id }, jwtSecret(), { expiresIn: "30m" });
    }
  }

  return null;
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing bearer token" });
    return;
  }

  try {
    const decoded = jwt.verify(header.slice("Bearer ".length), jwtSecret()) as { sub: string };
    req.userId = decoded.sub;
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}
