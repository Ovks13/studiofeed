import http from "http";
import express from "express";
import cors from "cors";
import { Server } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { createHash, timingSafeEqual } from "crypto";
import { VENUES, ROOM_SHAPES, PROXIMITY_MAX_UNITS, DOWNVOTE_CUTOFF, SocialLink, SocialShareAudience, isSocialPlatform, isSocialShareAudience, parseSocialInput, sanitizeSocialAudience, sanitizeSocialLinks, socialPlatformMeta } from "@studiofeed/shared";
import { StudioRoom } from "./rooms/StudioRoom.js";

const PORT = Number(process.env.PORT) || 2567;
const app = express();

app.use(cors());
app.use(express.json());

// Backend-ready account registry enforcing strictly 1 account per normalized email.
interface ServerAccount {
  email: string;
  displayName: string;
  provider: "apple" | "gmail" | "email";
  isFounder: boolean;
  createdAt: number;
}
/** Server-side founder secret (set FOUNDER_KEY in the server environment). Never exposed publicly. */
const FOUNDER_KEY = process.env.FOUNDER_KEY || "";
function founderKeyMatches(candidate: unknown): boolean {
  if (!FOUNDER_KEY || typeof candidate !== "string" || !candidate) return false;
  const a = createHash("sha256").update(candidate.trim()).digest();
  const b = createHash("sha256").update(FOUNDER_KEY).digest();
  return timingSafeEqual(a, b);
}
/** The single Founder email bound on first verified founder registration (optional FOUNDER_EMAIL pins it). */
let boundFounderEmail: string | null = process.env.FOUNDER_EMAIL ? process.env.FOUNDER_EMAIL.trim().toLowerCase() : null;
const accountsByEmail = new Map<string, ServerAccount>();

function normalizeEmail(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "studiofeed-server",
    venues: VENUES.length,
    roomShapes: ROOM_SHAPES.length,
    proximityMaxUnits: PROXIMITY_MAX_UNITS,
    downvoteCutoff: DOWNVOTE_CUTOFF,
    authProviders: {
      apple: Boolean(process.env.APPLE_CLIENT_ID && process.env.APPLE_TEAM_ID),
      google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      email: true
    }
  });
});

app.post("/api/auth/register", (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const displayName = typeof req.body?.displayName === "string" ? req.body.displayName.trim().slice(0, 24) : "";
  const provider = req.body?.provider === "apple" || req.body?.provider === "gmail" ? req.body.provider : "email";
  const normName = displayName.toLowerCase();
  // Founder status is NEVER taken from the client isFounder flag or from the Aura name.
  // Only a valid Founder key (plus the bound Founder email, once bound) grants it.
  const wantsFounder = typeof req.body?.founderKey === "string" && req.body.founderKey.length > 0;
  const isFounder = wantsFounder && founderKeyMatches(req.body.founderKey) && (!boundFounderEmail || boundFounderEmail === email);
  if (wantsFounder && !isFounder) {
    res.status(403).json({ ok: false, error: "Founder verification failed." });
    return;
  }
  if (isFounder) boundFounderEmail = email;
  const finalName = isFounder ? "Ovks" : displayName || email.split("@")[0];

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ ok: false, error: "Please enter a valid email address." });
    return;
  }
  if (accountsByEmail.has(email)) {
    res.status(409).json({ ok: false, duplicate: true, error: "An account with this email already exists — sign in instead." });
    return;
  }

  if (finalName.trim().length < 2 || finalName.trim().length > 24) {
    res.status(400).json({ ok: false, error: "Aura name must be 2–24 characters." });
    return;
  }
  const normFinal = finalName.trim().toLowerCase();
  if ((normFinal === "ovks" && !isFounder) || [...accountsByEmail.values()].some((a) => a.displayName.trim().toLowerCase() === normFinal)) {
    res.status(409).json({ ok: false, avatarNameTaken: true, error: "That Aura name is already taken." });
    return;
  }

  const account: ServerAccount = {
    email,
    displayName: finalName.trim(),
    provider,
    isFounder,
    createdAt: Date.now()
  };
  accountsByEmail.set(email, account);
  res.status(201).json({ ok: true, account });
});

app.post("/api/auth/login", (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!email) {
    res.status(400).json({ ok: false, error: "Please enter your email address." });
    return;
  }
  const account = accountsByEmail.get(email);
  if (!account) {
    res.status(404).json({ ok: false, error: "No account found for that email — create an account instead." });
    return;
  }
  // Never report founder privileges for an account that is not the bound Founder account.
  const safeAccount = { ...account, isFounder: account.isFounder && boundFounderEmail === email };
  res.json({ ok: true, account: safeAccount });
});

app.get("/api/auth/oauth/apple", (_req, res) => {
  if (!process.env.APPLE_CLIENT_ID || !process.env.APPLE_TEAM_ID) {
    res.status(501).json({
      ok: false,
      provider: "apple",
      configured: false,
      message: "Set APPLE_CLIENT_ID, APPLE_TEAM_ID, and APPLE_PRIVATE_KEY to enable live Sign in with Apple OAuth."
    });
    return;
  }
  const redirectUri = process.env.APPLE_REDIRECT_URI || `http://localhost:${PORT}/api/auth/oauth/apple/callback`;
  const authUrl = `https://appleid.apple.com/auth/authorize?response_type=code&client_id=${encodeURIComponent(process.env.APPLE_CLIENT_ID)}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=name%20email`;
  res.json({ ok: true, provider: "apple", configured: true, authUrl });
});

app.post("/api/auth/oauth/apple/callback", (req, res) => {
  res.json({ ok: true, provider: "apple", received: Boolean(req.body?.code || req.body?.id_token) });
});

app.get("/api/auth/oauth/google", (_req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    res.status(501).json({
      ok: false,
      provider: "gmail",
      configured: false,
      message: "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to enable live Google / Gmail OAuth."
    });
    return;
  }
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || `http://localhost:${PORT}/api/auth/oauth/google/callback`;
  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?response_type=code&client_id=${encodeURIComponent(process.env.GOOGLE_CLIENT_ID)}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=openid%20email%20profile`;
  res.json({ ok: true, provider: "gmail", configured: true, authUrl });
});

app.post("/api/auth/oauth/google/callback", (req, res) => {
  res.json({ ok: true, provider: "gmail", received: Boolean(req.body?.code) });
});


// ---------- Social media account linking & optional privacy ----------
interface ServerSocialSettings {
  socialShareAudience: SocialShareAudience;
  socialLinks: SocialLink[];
  updatedAt: number;
}
const socialSettingsByEmail = new Map<string, ServerSocialSettings>();
const socialFollowLog: { from: string; target: string; platform: string; at: number }[] = [];

/** Platforms that currently expose an OAuth-authorized follow API usable by third parties (none today for follows). */
const OAUTH_FOLLOW_SUPPORT: Record<string, boolean> = {
  tiktok: false, instagram: false, appleMusic: false, soundcloud: false, spotify: false, snapchat: false,
  twitch: false, steam: false, xbox: false, psn: false
};

app.put("/api/auth/social-links", (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ ok: false, error: "Please provide a valid account email." });
    return;
  }
  if (req.body?.socialShareAudience !== undefined && !isSocialShareAudience(req.body.socialShareAudience)) {
    res.status(400).json({ ok: false, error: "socialShareAudience must be 'private', 'friends', or 'everyone'." });
    return;
  }
  const rawLinks = Array.isArray(req.body?.socialLinks) ? (req.body.socialLinks as unknown[]) : [];
  const errors: { platform: unknown; error: string }[] = [];
  const accepted: SocialLink[] = [];
  for (const item of rawLinks) {
    const rec = (item ?? {}) as { platform?: unknown; handle?: unknown; input?: unknown; shareable?: unknown };
    if (!isSocialPlatform(rec.platform)) {
      errors.push({ platform: rec.platform, error: "Unknown social platform." });
      continue;
    }
    const parsed = parseSocialInput(rec.platform, typeof rec.input === "string" ? rec.input : rec.handle, rec.shareable !== false);
    if (!parsed.ok) errors.push({ platform: rec.platform, error: parsed.error });
    else accepted.push(parsed.link);
  }
  if (errors.length > 0) {
    res.status(400).json({ ok: false, error: "Some social links were invalid.", errors });
    return;
  }
  const prev = socialSettingsByEmail.get(email);
  const settings: ServerSocialSettings = {
    socialShareAudience: sanitizeSocialAudience(req.body?.socialShareAudience ?? prev?.socialShareAudience),
    socialLinks: sanitizeSocialLinks(accepted),
    updatedAt: Date.now()
  };
  socialSettingsByEmail.set(email, settings);
  res.json({ ok: true, email, registered: accountsByEmail.has(email), ...settings });
});

app.get("/api/auth/social-links", (req, res) => {
  const email = normalizeEmail(req.query?.email);
  const settings = socialSettingsByEmail.get(email);
  res.json({ ok: true, email, socialShareAudience: settings?.socialShareAudience ?? "friends", socialLinks: settings?.socialLinks ?? [] });
});

app.post("/api/auth/social-follow", (req, res) => {
  const platform = req.body?.platform;
  if (!isSocialPlatform(platform)) {
    res.status(400).json({ ok: false, error: "Unknown social platform." });
    return;
  }
  const parsed = parseSocialInput(platform, typeof req.body?.url === "string" && req.body.url ? req.body.url : req.body?.handle);
  if (!parsed.ok) {
    res.status(400).json({ ok: false, error: parsed.error });
    return;
  }
  const from = normalizeEmail(req.body?.fromEmail);
  const target = typeof req.body?.targetId === "string" ? req.body.targetId.slice(0, 64) : "";
  socialFollowLog.push({ from, target, platform, at: Date.now() });
  if (socialFollowLog.length > 5000) socialFollowLog.splice(0, socialFollowLog.length - 5000);
  const meta = socialPlatformMeta(platform);
  const oauthReady = OAUTH_FOLLOW_SUPPORT[platform] && Boolean(process.env[`${platform.toUpperCase()}_CLIENT_ID`]);
  res.json({
    ok: true,
    status: "handoff",
    mode: oauthReady ? "oauth_api" : "direct_link",
    platform,
    handle: parsed.link.handle,
    followUrl: parsed.link.url,
    action: meta.verb,
    oauthFollowSupported: Boolean(oauthReady),
    message: `${meta.verb} @${parsed.link.handle} on ${meta.name} via the platform's own page.`
  });
});

const httpServer = http.createServer(app);
const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer })
});

gameServer.define("venue", StudioRoom);
gameServer.define("private_room", StudioRoom);

httpServer.listen(PORT, () => {
  console.log(`StudioFeed multiplayer server listening on http://localhost:${PORT}`);
});
