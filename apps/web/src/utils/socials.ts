import {
  SOCIAL_PLATFORMS,
  SocialLink,
  SocialPlatform,
  SocialSettings,
  SocialShareAudience,
  parseSocialInput,
  sanitizeSocialAudience,
  sanitizeSocialLinks,
  socialPlatformMeta
} from "@studiofeed/shared";

export { SOCIAL_PLATFORMS, parseSocialInput, socialPlatformMeta };
export type { SocialLink, SocialPlatform, SocialSettings, SocialShareAudience };

/** Optional backend base URL (e.g. the hosted multiplayer server). Empty = local-only, no network calls. */
const API_BASE: string = ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_URL ?? "").replace(/\/$/, "");

/** Opens a safe https platform URL: new tab on PC, native app handoff via Universal/App Links on mobile. */
export function openSocialUrl(url: string): boolean {
  if (!/^https:\/\//i.test(url)) return false;
  try {
    const u = new URL(url);
    const allowed = SOCIAL_PLATFORMS.some((p) => p.hosts.includes(u.hostname.toLowerCase()));
    if (!allowed) return false;
  } catch {
    return false;
  }
  const w = window.open(url, "_blank", "noopener,noreferrer");
  if (w) w.opener = null;
  return true;
}

export function platformHomeUrl(platform: SocialPlatform): string {
  return socialPlatformMeta(platform).homeUrl;
}

/** Fire-and-forget sync to PUT /api/auth/social-links (only when a backend URL is configured). */
export function syncSocialLinksToServer(email: string, settings: SocialSettings): void {
  if (!API_BASE) return;
  try {
    void fetch(API_BASE + "/api/auth/social-links", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        socialShareAudience: sanitizeSocialAudience(settings.socialShareAudience),
        socialLinks: sanitizeSocialLinks(settings.socialLinks)
      })
    }).catch(() => undefined);
  } catch {
    // non-blocking
  }
}

/** Fire-and-forget POST /api/auth/social-follow (only when a backend URL is configured). */
export function notifySocialFollow(input: { fromEmail: string; targetId: string; link: SocialLink }): void {
  if (!API_BASE) return;
  try {
    void fetch(API_BASE + "/api/auth/social-follow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fromEmail: input.fromEmail, targetId: input.targetId, platform: input.link.platform, handle: input.link.handle, url: input.link.url })
    }).catch(() => undefined);
  } catch {
    // non-blocking
  }
}

export function socialFollowKey(targetName: string, platform: SocialPlatform): string {
  return targetName.trim().toLowerCase() + ":" + platform;
}
