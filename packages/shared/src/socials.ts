// ---------- Social & music account linking (TikTok, Instagram, Apple Music, SoundCloud, Spotify, Snapchat) ----------
export type SocialPlatform = 'tiktok' | 'instagram' | 'appleMusic' | 'soundcloud' | 'spotify' | 'snapchat';
/** Who may see & add/follow a player's linked socials inside StudioFeed. Default: 'friends'. */
export type SocialShareAudience = 'private' | 'friends' | 'everyone';

export interface SocialPlatformMeta {
  id: SocialPlatform;
  name: string;
  /** Platform home page, opened when the player has not linked this platform. */
  homeUrl: string;
  hosts: string[];
  /** Verb used on one-tap buttons: "Follow on Apple Music" / "Add on Snapchat". */
  verb: 'Follow' | 'Add';
  doneLabel: 'Following ✓' | 'Added ✓';
  handleHint: string;
}

export const SOCIAL_PLATFORMS: SocialPlatformMeta[] = [
  { id: 'tiktok', name: 'TikTok', homeUrl: 'https://www.tiktok.com/', hosts: ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com'], verb: 'Follow', doneLabel: 'Following ✓', handleHint: '@username' },
  { id: 'instagram', name: 'Instagram', homeUrl: 'https://www.instagram.com/', hosts: ['instagram.com', 'www.instagram.com', 'm.instagram.com'], verb: 'Follow', doneLabel: 'Following ✓', handleHint: '@username' },
  { id: 'appleMusic', name: 'Apple Music', homeUrl: 'https://music.apple.com/', hosts: ['music.apple.com'], verb: 'Follow', doneLabel: 'Following ✓', handleHint: '@handle or music.apple.com URL' },
  { id: 'soundcloud', name: 'SoundCloud', homeUrl: 'https://soundcloud.com/', hosts: ['soundcloud.com', 'www.soundcloud.com', 'm.soundcloud.com'], verb: 'Follow', doneLabel: 'Following ✓', handleHint: 'username or profile URL' },
  { id: 'spotify', name: 'Spotify', homeUrl: 'https://open.spotify.com/', hosts: ['open.spotify.com'], verb: 'Follow', doneLabel: 'Following ✓', handleHint: 'username or open.spotify.com/artist/... URL' },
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
  if (platform === 'spotify') {
    if (handle.startsWith('artist/')) {
      return 'https://open.spotify.com/artist/' + encodeURIComponent(handle.slice(7));
    }
    if (handle.startsWith('user/')) {
      return 'https://open.spotify.com/user/' + encodeURIComponent(handle.slice(5));
    }
    return 'https://open.spotify.com/user/' + encodeURIComponent(handle);
  }
  if (platform === 'appleMusic') {
    if (handle.startsWith('artist/')) {
      const rest = handle.slice(7).split('/').map(encodeURIComponent).join('/');
      return 'https://music.apple.com/us/artist/' + rest;
    }
    return 'https://music.apple.com/profile/' + encodeURIComponent(handle);
  }
  const h = encodeURIComponent(handle);
  switch (platform) {
    case 'tiktok': return 'https://www.tiktok.com/@' + h;
    case 'instagram': return 'https://www.instagram.com/' + h + '/';
    case 'soundcloud': return 'https://soundcloud.com/' + h;
    case 'snapchat': return 'https://www.snapchat.com/add/' + h;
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
  if (typeof rawInput !== 'string') return { ok: false, error: 'Enter your ' + meta.name + ' ' + meta.handleHint + '.' };
  const raw = rawInput.trim();
  if (!raw) return { ok: false, error: 'Enter your ' + meta.name + ' ' + meta.handleHint + '.' };
  if (raw.length > 300) return { ok: false, error: 'That input is too long.' };
  if (/[\s<>"'`\\]/.test(raw)) return { ok: false, error: 'Handles cannot contain spaces or special characters.' };
  if (/^(javascript|data|vbscript|file|blob|about):/i.test(raw)) return { ok: false, error: 'Only https:// links to ' + meta.name + ' are allowed.' };

  // Spotify: plain username, "artist/<id>", "user/<id>", or open.spotify.com/user/... / artist/...
  if (platform === 'spotify') {
    const isShorthand = /^(artist|user)\/[A-Za-z0-9._-]{1,50}$/i.test(raw);
    const looksLikeUrl = !isShorthand && (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) || raw.includes('/') || /^(www\.|m\.|open\.)/i.test(raw) || /\.(com|co\.uk)\b/i.test(raw));
    let kind: 'user' | 'artist' = 'user';
    let id = '';
    if (isShorthand) {
      const [k, rest] = raw.split('/');
      kind = k.toLowerCase() === 'artist' ? 'artist' : 'user';
      id = rest;
    } else if (looksLikeUrl) {
      let urlText = raw;
      if (/^http:\/\//i.test(urlText)) urlText = 'https://' + urlText.slice(7);
      else if (!/^https:\/\//i.test(urlText)) {
        if (/^[a-z][a-z0-9+.-]*:/i.test(urlText)) return { ok: false, error: 'Only https:// links to Spotify are allowed.' };
        urlText = 'https://' + urlText;
      }
      let u: URL;
      try { u = new URL(urlText); } catch { return { ok: false, error: 'That does not look like a valid Spotify link.' }; }
      if (u.protocol !== 'https:') return { ok: false, error: 'Only https:// links to Spotify are allowed.' };
      if (u.username || u.password || u.port) return { ok: false, error: 'That link is not a valid Spotify profile.' };
      if (u.hostname.toLowerCase() !== 'open.spotify.com') return { ok: false, error: 'Only open.spotify.com user or artist links are allowed.' };
      const parts = u.pathname.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
      const offset = parts[0]?.toLowerCase().startsWith('intl-') ? 1 : 0;
      const seg = parts[offset]?.toLowerCase();
      if (seg === 'artist' || seg === 'user') {
        kind = seg;
        id = parts[offset + 1] ?? '';
      } else {
        return { ok: false, error: 'Paste an open.spotify.com/user/... or open.spotify.com/artist/... link, or your Spotify username.' };
      }
    } else {
      id = raw.replace(/^@+/, '');
    }
    id = id.trim().replace(/^@+/, '');
    if (!id || !HANDLE_RE.test(id) || /^[._-]+$/.test(id) || id.includes('..')) {
      return { ok: false, error: 'Spotify usernames or IDs can only use letters, numbers, periods, underscores, and hyphens.' };
    }
    const handle = kind === 'artist' ? 'artist/' + id : id;
    return { ok: true, link: { platform: 'spotify', handle, url: socialProfileUrl('spotify', handle), shareable: shareable !== false } };
  }

  // Apple Music: @handle / username, "artist/<slug-or-id>", or music.apple.com/profile/... / music.apple.com/<cc>/artist/...
  if (platform === 'appleMusic') {
    const isArtistShort = /^artist\/[A-Za-z0-9._-]{1,50}(\/[A-Za-z0-9._-]{1,50})?$/i.test(raw);
    const looksLikeUrl = !isArtistShort && (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) || raw.includes('/') || /^(www\.|music\.)/i.test(raw) || /\.(com|co\.uk)\b/i.test(raw));
    let handle = '';
    if (isArtistShort) {
      handle = 'artist/' + raw.slice(7);
    } else if (looksLikeUrl) {
      let urlText = raw;
      if (/^http:\/\//i.test(urlText)) urlText = 'https://' + urlText.slice(7);
      else if (!/^https:\/\//i.test(urlText)) {
        if (/^[a-z][a-z0-9+.-]*:/i.test(urlText)) return { ok: false, error: 'Only https:// links to Apple Music are allowed.' };
        urlText = 'https://' + urlText;
      }
      let u: URL;
      try { u = new URL(urlText); } catch { return { ok: false, error: 'That does not look like a valid Apple Music link.' }; }
      if (u.protocol !== 'https:') return { ok: false, error: 'Only https:// links to Apple Music are allowed.' };
      if (u.username || u.password || u.port) return { ok: false, error: 'That link is not a valid Apple Music profile.' };
      if (u.hostname.toLowerCase() !== 'music.apple.com') return { ok: false, error: 'Only music.apple.com profile or artist links are allowed.' };
      const parts = u.pathname.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
      const profileIdx = parts.findIndex((p) => p.toLowerCase() === 'profile');
      const artistIdx = parts.findIndex((p) => p.toLowerCase() === 'artist');
      if (profileIdx >= 0 && parts[profileIdx + 1]) {
        handle = parts[profileIdx + 1].replace(/^@+/, '');
      } else if (artistIdx >= 0 && parts[artistIdx + 1]) {
        const seg1 = parts[artistIdx + 1];
        const seg2 = parts[artistIdx + 2];
        handle = seg2 ? 'artist/' + seg1 + '/' + seg2 : 'artist/' + seg1;
      } else {
        return { ok: false, error: 'Paste a music.apple.com/profile/... or music.apple.com/.../artist/... link, or your @handle.' };
      }
    } else {
      handle = raw.replace(/^@+/, '');
    }
    const checkParts = handle.startsWith('artist/') ? handle.slice(7).split('/') : [handle];
    if (!handle || checkParts.some((seg) => !seg || !HANDLE_RE.test(seg) || /^[._-]+$/.test(seg) || seg.includes('..'))) {
      return { ok: false, error: 'Apple Music handles can only use letters, numbers, periods, underscores, and hyphens.' };
    }
    return { ok: true, link: { platform: 'appleMusic', handle, url: socialProfileUrl('appleMusic', handle), shareable: shareable !== false } };
  }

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
    try { u = new URL(urlText); } catch { return { ok: false, error: 'That does not look like a valid ' + meta.name + ' link.' }; }
    if (u.protocol !== 'https:') return { ok: false, error: 'Only https:// links to ' + meta.name + ' are allowed.' };
    if (u.username || u.password || u.port) return { ok: false, error: 'That link is not a valid ' + meta.name + ' profile.' };
    const host = u.hostname.toLowerCase();
    if (!meta.hosts.includes(host)) return { ok: false, error: 'That link is not on ' + meta.name + '. Paste your ' + meta.name + ' profile link or ' + meta.handleHint + '.' };
    const parts = u.pathname.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
    if (platform === 'snapchat' && parts[0]?.toLowerCase() === 'add') {
      handle = parts[1] ?? '';
    } else {
      handle = parts[0] ?? '';
      if (RESERVED_PATHS.has(handle.toLowerCase().replace(/^@/, ''))) handle = '';
    }
  } else {
    handle = raw;
  }
  handle = handle.trim().replace(/^@+/, '');
  if (!handle) return { ok: false, error: "Couldn't find a " + meta.name + ' username in that link.' };
  if (!HANDLE_RE.test(handle) || /^[._-]+$/.test(handle) || handle.includes('..')) {
    return { ok: false, error: meta.name + ' usernames can only use letters, numbers, periods, underscores, and hyphens.' };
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
