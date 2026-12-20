// ---------- Social media account linking (TikTok, Instagram, Facebook, SoundCloud, Pinterest, Snapchat) ----------
export type SocialPlatform = 'tiktok' | 'instagram' | 'facebook' | 'soundcloud' | 'pinterest' | 'snapchat';
/** Who may see & add/follow a player's linked socials inside StudioFeed. Default: 'friends'. */
export type SocialShareAudience = 'private' | 'friends' | 'everyone';

export interface SocialPlatformMeta {
  id: SocialPlatform;
  name: string;
  /** Platform home page, opened when the player has not linked this platform. */
  homeUrl: string;
  hosts: string[];
  /** Verb used on one-tap buttons: "Follow on TikTok" / "Add on Snapchat". */
  verb: 'Follow' | 'Add';
  doneLabel: 'Following ✓' | 'Added ✓';
  handleHint: string;
}

export const SOCIAL_PLATFORMS: SocialPlatformMeta[] = [
  { id: 'tiktok', name: 'TikTok', homeUrl: 'https://www.tiktok.com/', hosts: ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com'], verb: 'Follow', doneLabel: 'Following ✓', handleHint: '@username' },
  { id: 'instagram', name: 'Instagram', homeUrl: 'https://www.instagram.com/', hosts: ['instagram.com', 'www.instagram.com', 'm.instagram.com'], verb: 'Follow', doneLabel: 'Following ✓', handleHint: '@username' },
  { id: 'facebook', name: 'Facebook', homeUrl: 'https://www.facebook.com/', hosts: ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.com', 'www.fb.com'], verb: 'Add', doneLabel: 'Added ✓', handleHint: 'username or profile URL' },
  { id: 'soundcloud', name: 'SoundCloud', homeUrl: 'https://soundcloud.com/', hosts: ['soundcloud.com', 'www.soundcloud.com', 'm.soundcloud.com'], verb: 'Follow', doneLabel: 'Following ✓', handleHint: 'username or profile URL' },
  { id: 'pinterest', name: 'Pinterest', homeUrl: 'https://www.pinterest.com/', hosts: ['pinterest.com', 'www.pinterest.com', 'pinterest.co.uk', 'www.pinterest.co.uk', 'ca.pinterest.com'], verb: 'Follow', doneLabel: 'Following ✓', handleHint: 'username' },
  { id: 'snapchat', name: 'Snapchat', homeUrl: 'https://www.snapchat.com/', hosts: ['snapchat.com', 'www.snapchat.com'], verb: 'Add', doneLabel: 'Added ✓', handleHint: 'username' }
];

export function socialPlatformMeta(platform: SocialPlatform): SocialPlatformMeta {
  return SOCIAL_PLATFORMS.find((p) => p.id === platform) ?? SOCIAL_PLATFORMS[0];
}

export function isSocialPlatform(value: unknown): value is SocialPlatform {
  return typeof value === 'string' && SOCIAL_PLATFORMS.some((p) => p.id === value);
}

export function isSocialShareAudience(value: unknown): value is SocialShareAudience {
  return value === 'private' || value === 'friends' || value === 'everyone';
}

export interface SocialLink {
  platform: SocialPlatform;
  handle: string;
  /** Canonical, safe https:// profile URL on the platform's own domain. */
  url: string;
  /** Per-platform "Allow others to add me" toggle. */
  shareable: boolean;
}

export interface SocialSettings {
  socialShareAudience: SocialShareAudience;
  socialLinks: SocialLink[];
}

export const DEFAULT_SOCIAL_AUDIENCE: SocialShareAudience = 'friends';

const HANDLE_RE = /^[A-Za-z0-9._-]{1,50}$/;
const RESERVED_PATHS = new Set(['p', 'reel', 'reels', 'stories', 'explore', 'accounts', 'share', 'watch', 'groups', 'pages', 'profile.php', 'add', 'home', 'discover', 'search', 'login', 'settings']);

/** Canonical profile URL for a validated handle. */
export function socialProfileUrl(platform: SocialPlatform, handle: string): string {
  const h = encodeURIComponent(handle);
  switch (platform) {
    case 'tiktok': return `https://www.tiktok.com/@${h}`;
    case 'instagram': return `https://www.instagram.com/${h}/`;
    case 'facebook': return /^\d{5,}$/.test(handle) ? `https://www.facebook.com/profile.php?id=${h}` : `https://www.facebook.com/${h}`;
    case 'soundcloud': return `https://soundcloud.com/${h}`;
    case 'pinterest': return `https://www.pinterest.com/${h}/`;
    case 'snapchat': return `https://www.snapchat.com/add/${h}`;
  }
}

export type SocialParseResult = { ok: true; link: SocialLink } | { ok: false; error: string };

/**
 * Accepts "@handle", "handle", or a full platform profile URL and returns a validated,
 * canonical { platform, handle, url, shareable }. Only https URLs on the platform's own
 * domains are accepted (javascript:, data:, and foreign domains are rejected).
 */
export function parseSocialInput(platform: SocialPlatform, rawInput: unknown, shareable = true): SocialParseResult {
  const meta = socialPlatformMeta(platform);
  if (!isSocialPlatform(platform)) return { ok: false, error: 'Unknown social platform.' };
  if (typeof rawInput !== 'string') return { ok: false, error: `Enter your ${meta.name} ${meta.handleHint}.` };
  let raw = rawInput.trim();
  if (!raw) return { ok: false, error: `Enter your ${meta.name} ${meta.handleHint}.` };
  if (raw.length > 300) return { ok: false, error: 'That input is too long.' };
  if (/[\s<>"'`\\]/.test(raw)) return { ok: false, error: 'Handles cannot contain spaces or special characters.' };
  if (/^(javascript|data|vbscript|file|blob|about):/i.test(raw)) return { ok: false, error: 'Only https:// links to ' + meta.name + ' are allowed.' };

  let handle = '';
  const looksLikeUrl = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) || raw.includes('/') || /^(www\.|m\.)/i.test(raw) || meta.hosts.some((h) => raw.toLowerCase().startsWith(h + '/')) || /\.(com|co\.uk)\b/i.test(raw);
  if (looksLikeUrl) {
    let urlText = raw;
    if (/^http:\/\//i.test(urlText)) urlText = 'https://' + urlText.slice(7);
    else if (!/^https:\/\//i.test(urlText)) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(urlText)) return { ok: false, error: 'Only https:// links to ' + meta.name + ' are allowed.' };
      urlText = 'https://' + urlText;
    }
    let u: URL;
    try {
      u = new URL(urlText);
    } catch {
      return { ok: false, error: 'That does not look like a valid ' + meta.name + ' link.' };
    }
    if (u.protocol !== 'https:') return { ok: false, error: 'Only https:// links to ' + meta.name + ' are allowed.' };
    if (u.username || u.password || u.port) return { ok: false, error: 'That link is not a valid ' + meta.name + ' profile.' };
    const host = u.hostname.toLowerCase();
    if (!meta.hosts.includes(host)) return { ok: false, error: `That link is not on ${meta.name}. Paste your ${meta.name} profile link or ${meta.handleHint}.` };
    const parts = u.pathname.split('/').filter(Boolean).map((p) => {
      try { return decodeURIComponent(p); } catch { return p; }
    });
    if (platform === 'facebook' && parts[0]?.toLowerCase() === 'profile.php') {
      handle = u.searchParams.get('id') ?? '';
    } else if (platform === 'snapchat' && parts[0]?.toLowerCase() === 'add') {
      handle = parts[1] ?? '';
    } else {
      handle = parts[0] ?? '';
      if (RESERVED_PATHS.has(handle.toLowerCase().replace(/^@/, ''))) handle = '';
    }
  } else {
    handle = raw;
  }
  handle = handle.trim().replace(/^@+/, '');
  if (!handle) return { ok: false, error: `Couldn't find a ${meta.name} username in that link.` };
  if (!HANDLE_RE.test(handle) || /^[._-]+$/.test(handle) || handle.includes('..')) {
    return { ok: false, error: `${meta.name} usernames can only use letters, numbers, periods, underscores, and hyphens.` };
  }
  if (platform === 'snapchat' && (handle.length < 3 || handle.length > 15)) {
    return { ok: false, error: 'Snapchat usernames are 3–15 characters.' };
  }
  return { ok: true, link: { platform, handle, url: socialProfileUrl(platform, handle), shareable: shareable !== false } };
}

/** Re-validates stored/remote social links, dropping anything unsafe and de-duplicating platforms. */
export function sanitizeSocialLinks(input: unknown): SocialLink[] {
  if (!Array.isArray(input)) return [];
  const out: SocialLink[] = [];
  for (const item of input) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<SocialLink> & { input?: unknown };
    if (!isSocialPlatform(rec.platform)) continue;
    const parsed = parseSocialInput(rec.platform, typeof rec.handle === 'string' ? rec.handle : rec.input, rec.shareable !== false);
    if (!parsed.ok) continue;
    const idx = out.findIndex((l) => l.platform === parsed.link.platform);
    if (idx >= 0) out[idx] = parsed.link;
    else out.push(parsed.link);
  }
  return SOCIAL_PLATFORMS.map((p) => out.find((l) => l.platform === p.id)).filter((l): l is SocialLink => Boolean(l));
}

export function sanitizeSocialAudience(value: unknown): SocialShareAudience {
  return isSocialShareAudience(value) ? value : DEFAULT_SOCIAL_AUDIENCE;
}

export type SocialVisibility = 'visible' | 'private' | 'friends-only';

/** Applies an Aura's audience + per-platform shareable toggles for a viewer. */
export function visibleSocialLinks(
  settings: Partial<SocialSettings> | undefined,
  viewer: { isSelf?: boolean; isFriend?: boolean }
): { visibility: SocialVisibility; links: SocialLink[] } {
  const links = sanitizeSocialLinks(settings?.socialLinks);
  if (viewer.isSelf) return { visibility: 'visible', links };
  const audience = sanitizeSocialAudience(settings?.socialShareAudience);
  if (audience === 'private') return { visibility: 'private', links: [] };
  if (audience === 'friends' && !viewer.isFriend) return { visibility: 'friends-only', links: [] };
  return { visibility: 'visible', links: links.filter((l) => l.shareable) };
}
