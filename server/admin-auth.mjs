import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const COOKIE_NAME = "pm_admin_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function sha256Buf(str) {
  return crypto.createHash("sha256").update(String(str || ""), "utf8").digest();
}

function safeCompareStrings(a, b) {
  if (!a || !b) return false;
  return crypto.timingSafeEqual(sha256Buf(a), sha256Buf(b));
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of String(cookieHeader).split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function createAdminAuth({ dataDir, env = process.env }) {
  fs.mkdirSync(dataDir, { recursive: true });
  const secretFilePath = path.join(dataDir, ".admin_password");

  let adminPassword = String(env.ADMIN_PASSWORD || env.ADMIN_TOKEN || "").trim();
  let passwordSource = adminPassword ? "env" : "generated_file";

  if (!adminPassword) {
    if (fs.existsSync(secretFilePath)) {
      adminPassword = fs.readFileSync(secretFilePath, "utf8").trim();
    }
    if (!adminPassword) {
      adminPassword = `pm-${crypto.randomBytes(9).toString("base64url")}`;
      fs.writeFileSync(secretFilePath, `${adminPassword}\n`, { mode: 0o600 });
    }
  }

  // Derive signing key from admin password + per-boot/persisted salt so changing ADMIN_PASSWORD invalidates old sessions
  const signingSecret = crypto
    .createHmac("sha256", "purrfect-memoir-admin-v1")
    .update(adminPassword)
    .digest();

  // Simple in-memory brute-force rate limiter per client IP
  const failedAttempts = new Map(); // ip -> { count, resetAt }

  function getClientIp(req) {
    return (
      String(req.headers["cf-connecting-ip"] || "").trim() ||
      String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
      req.socket?.remoteAddress ||
      "unknown"
    );
  }

  function checkRateLimit(req) {
    const ip = getClientIp(req);
    const now = Date.now();
    const rec = failedAttempts.get(ip);
    if (!rec || now > rec.resetAt) {
      return { allowed: true };
    }
    if (rec.count >= 8) {
      return { allowed: false, retryAfterSec: Math.ceil((rec.resetAt - now) / 1000) };
    }
    return { allowed: true };
  }

  function recordFailedAttempt(req) {
    const ip = getClientIp(req);
    const now = Date.now();
    const rec = failedAttempts.get(ip);
    if (!rec || now > rec.resetAt) {
      failedAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    } else {
      rec.count += 1;
    }
  }

  function clearFailedAttempts(req) {
    failedAttempts.delete(getClientIp(req));
  }

  function signSessionToken() {
    const exp = Date.now() + SESSION_TTL_MS;
    const nonce = crypto.randomBytes(8).toString("hex");
    const payload = `${exp}.${nonce}`;
    const sig = crypto.createHmac("sha256", signingSecret).update(payload).digest("base64url");
    return `${payload}.${sig}`;
  }

  function verifySessionToken(token) {
    if (!token || typeof token !== "string") return false;
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const [expStr, nonce, sig] = parts;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || Date.now() > exp) return false;
    const expectedSig = crypto
      .createHmac("sha256", signingSecret)
      .update(`${expStr}.${nonce}`)
      .digest("base64url");
    return safeCompareStrings(sig, expectedSig);
  }

  function isAuthenticated(req) {
    // 1. Header token check (X-Admin-Token or Bearer)
    const headerToken = String(req.headers["x-admin-token"] || "").trim();
    if (headerToken && safeCompareStrings(headerToken, adminPassword)) {
      return true;
    }
    const authHdr = String(req.headers["authorization"] || "").trim();
    if (authHdr.toLowerCase().startsWith("bearer ")) {
      const bearer = authHdr.slice(7).trim();
      if (bearer && safeCompareStrings(bearer, adminPassword)) return true;
    }

    // 2. Signed HttpOnly session cookie check
    const cookies = parseCookies(req.headers.cookie);
    return verifySessionToken(cookies[COOKIE_NAME]);
  }

  function verifyPassword(inputPassword) {
    return safeCompareStrings(String(inputPassword || "").trim(), adminPassword);
  }

  function buildSetCookieHeader(req) {
    const token = signSessionToken();
    const isHttps =
      req.headers["x-forwarded-proto"] === "https" || Boolean(req.headers["cf-connecting-ip"]);
    const maxAge = Math.floor(SESSION_TTL_MS / 1000);
    return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${
      isHttps ? "; Secure" : ""
    }`;
  }

  function buildClearCookieHeader() {
    return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;
  }

  function hashVisitor(req) {
    const ip = getClientIp(req);
    const ua = String(req.headers["user-agent"] || "");
    const dayBucket = new Date().toISOString().slice(0, 10);
    return crypto
      .createHash("sha256")
      .update(`${dayBucket}|${ip}|${ua}|pm-anon-salt`)
      .digest("hex")
      .slice(0, 16);
  }

  function detectDeviceType(req) {
    const ua = String(req.headers["user-agent"] || "").toLowerCase();
    if (!ua) return "other";
    if (/bot|crawler|spider|facebookexternalhit|slackbot|twitterbot|telegrambot|whatsapp|discordbot/i.test(ua)) {
      return "bot";
    }
    if (/iphone|ipad|ipod/.test(ua)) return "ios";
    if (/android/.test(ua)) return "android";
    if (/macintosh|windows nt|linux x86_64|cros/.test(ua)) return "desktop";
    return "other";
  }

  return {
    passwordSource,
    secretFilePath,
    checkRateLimit,
    recordFailedAttempt,
    clearFailedAttempts,
    verifyPassword,
    isAuthenticated,
    buildSetCookieHeader,
    buildClearCookieHeader,
    hashVisitor,
    detectDeviceType
  };
}
