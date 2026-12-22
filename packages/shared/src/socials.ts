// ---------- Social & music account linking (TikTok, Instagram, Apple Music, SoundCloud, Spotify, Snapchat) ----------
export type SocialPlatform = 'tiktok' | 'instagram' | 'appleMusic' | 'soundcloud' | 'spotify' | 'snapchat' | 'twitch' | 'steam' | 'xbox' | 'psn';
export type GamingPlatform = 'twitch' | 'steam' | 'xbox' | 'psn';
export const GAMING_PLATFORM_IDS: GamingPlatform[] = ['twitch', 'steam', 'xbox', 'psn'];
export function isGamingPlatform(p: unknown): p is GamingPlatform {
  return p === 'twitch' || p === 'steam' || p === 'xbox' || p === 'psn';
}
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
  /** 'social' (social & music) or 'gaming' (Twitch, Steam, Xbox, PSN). */
  category?: 'social' | 'music' | 'gaming';
  /** Label for the linking input, e.g. "Xbox Gamertag". */
  inputLabel?: string;
  /** Placeholder for the linking input. */
  placeholder?: string;
  /** IDs players add in-game (Steam, Xbox, PSN) get a one-tap Copy ID. */
  copyable?: boolean;
}

export const SOCIAL_PLATFORMS: SocialPlatformMeta[] = [
  { id: 'tiktok', name: 'TikTok', homeUrl: 'https://www.tiktok.com/', hosts: ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com'], verb: 'Follow', doneLabel: 'Following ✓', handleHint: '@username' },
  { id: 'instagram', name: 'Instagram', homeUrl: 'https://www.instagram.com/', hosts: ['instagram.com', 'www.instagram.com', 'm.instagram.com'], verb: 'Follow', doneLabel: 'Following ✓', handleHint: '@username' },
  { id: 'snapchat', name: 'Snapchat', homeUrl: 'https://www.snapchat.com/', hosts: ['snapchat.com', 'www.snapchat.com'], verb: 'Add', doneLabel: 'Added ✓', handleHint: 'username' },
  { id: 'spotify', name: 'Spotify', homeUrl: 'https://open.spotify.com/', hosts: ['open.spotify.com'], verb: 'Follow', doneLabel: 'Following ✓', handleHint: 'username or open.spotify.com/artist/... URL', category: 'music' },
  { id: 'appleMusic', name: 'Apple Music', homeUrl: 'https://music.apple.com/', hosts: ['music.apple.com'], verb: 'Follow', doneLabel: 'Following ✓', handleHint: '@handle or music.apple.com URL', category: 'music' },
  { id: 'soundcloud', name: 'SoundCloud', homeUrl: 'https://soundcloud.com/', hosts: ['soundcloud.com', 'www.soundcloud.com', 'm.soundcloud.com'], verb: 'Follow', doneLabel: 'Following ✓', handleHint: 'username or profile URL', category: 'music' },
  { id: 'twitch', name: 'Twitch', homeUrl: 'https://www.twitch.tv/', hosts: ['twitch.tv', 'www.twitch.tv', 'm.twitch.tv'], verb: 'Follow', doneLabel: 'Following ✓', handleHint: 'username', category: 'gaming', inputLabel: 'Twitch', placeholder: 'username' },
  { id: 'steam', name: 'Steam', homeUrl: 'https://steamcommunity.com/', hosts: ['steamcommunity.com', 'www.steamcommunity.com'], verb: 'Add', doneLabel: 'Added ✓', handleHint: 'Steam ID or profile name', category: 'gaming', inputLabel: 'Steam Account', placeholder: 'Steam ID or profile name', copyable: true },
  { id: 'xbox', name: 'Xbox', homeUrl: 'https://www.xbox.com/', hosts: ['xbox.com', 'www.xbox.com', 'account.xbox.com'], verb: 'Add', doneLabel: 'Added ✓', handleHint: 'Gamertag', category: 'gaming', inputLabel: 'Xbox Gamertag', placeholder: 'Gamertag', copyable: true },
  { id: 'psn', name: 'PSN', homeUrl: 'https://www.playstation.com/', hosts: ['psnprofiles.com', 'www.psnprofiles.com', 'my.playstation.com', 'www.playstation.com'], verb: 'Add', doneLabel: 'Added ✓', handleHint: 'PSN_ID', category: 'gaming', inputLabel: 'PSN ID', placeholder: 'PSN_ID', copyable: true }
];

/** How a handle is shown: "@user" for socials, the raw ID for gaming platforms. */
export function socialHandleLabel(link: { platform: SocialPlatform; handle: string }): string {
  return isGamingPlatform(link.platform) ? link.handle : '@' + link.handle;
}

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
    case 'twitch': return 'https://www.twitch.tv/' + h;
    case 'steam': return /^\d{17}$/.test(handle) ? 'https://steamcommunity.com/profiles/' + handle : 'https://steamcommunity.com/id/' + h;
    case 'xbox': return 'https://www.xbox.com/play/user/' + h;
    case 'psn': return 'https://psnprofiles.com/' + h;
  }
  return 'https://www.studiofeed.app/';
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
  if (isGamingPlatform(platform)) return parseGamingInput(platform, raw, shareable);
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

const GAMING_RULES: Record<GamingPlatform, { re: RegExp; error: string }> = {
  twitch: { re: /^[A-Za-z0-9_]{3,25}$/, error: 'Twitch usernames are 3–25 letters, numbers, or underscores.' },
  steam: { re: /^(\d{17}|[A-Za-z0-9_-]{2,32})$/, error: 'Enter your Steam custom profile name (2–32 letters, numbers, _ or -) or your 17-digit Steam64 ID.' },
  xbox: { re: /^[A-Za-z0-9](?:[A-Za-z0-9 ]{0,14}[A-Za-z0-9])?(?:#\d{1,4})?$/, error: 'Xbox Gamertags are up to 16 letters, numbers, and spaces (optionally with a #1234 suffix).' },
  psn: { re: /^[A-Za-z][A-Za-z0-9_-]{2,15}$/, error: 'PSN IDs are 3–16 characters: letters, numbers, hyphens, or underscores, starting with a letter.' }
};

/** Twitch / Steam / Xbox / PSN: accepts a bare ID, "@id", or a pasted profile URL. Xbox Gamertag spaces are preserved. */
function parseGamingInput(platform: GamingPlatform, raw: string, shareable: boolean): SocialParseResult {
  const meta = socialPlatformMeta(platform);
  if (/[<>"'`\\]/.test(raw)) return { ok: false, error: meta.inputLabel + ' cannot contain special characters.' };
  if (/^(javascript|data|vbscript|file|blob|about):/i.test(raw)) return { ok: false, error: 'Only https:// links to ' + meta.name + ' are allowed.' };
  let value = raw;
  const looksLikeUrl = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) || /^(www\.|m\.|my\.|account\.)?(twitch\.tv|steamcommunity\.com|xbox\.com|psnprofiles\.com|playstation\.com)(\/|$)/i.test(raw);
  if (looksLikeUrl) {
    let urlText = raw;
    if (/^http:\/\//i.test(urlText)) urlText = 'https://' + urlText.slice(7);
    else if (!/^https:\/\//i.test(urlText)) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(urlText)) return { ok: false, error: 'Only https:// links to ' + meta.name + ' are allowed.' };
      urlText = 'https://' + urlText;
    }
    let u: URL;
    try { u = new URL(urlText); } catch { return { ok: false, error: 'That does not look like a valid ' + meta.name + ' link.' }; }
    if (u.username || u.password || u.port || !meta.hosts.includes(u.hostname.toLowerCase())) {
      return { ok: false, error: 'That link is not on ' + meta.name + '. Paste your ' + meta.inputLabel + ' instead.' };
    }
    const parts = u.pathname.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
    const lower = parts.map((p) => p.toLowerCase());
    value = '';
    if (platform === 'twitch') value = parts[0] ?? '';
    else if (platform === 'steam') { const i = lower.findIndex((p) => p === 'id' || p === 'profiles'); value = i >= 0 ? parts[i + 1] ?? '' : ''; }
    else if (platform === 'xbox') { const i = lower.findIndex((p) => p === 'user' || p === 'gamertag'); value = i >= 0 ? parts[i + 1] ?? '' : parts[parts.length - 1] ?? ''; }
    else { const i = lower.indexOf('profile'); value = i >= 0 ? parts[i + 1] ?? '' : parts[0] ?? ''; }
    if (!value) return { ok: false, error: "Couldn't find a " + meta.inputLabel + ' in that link.' };
  }
  value = value.trim().replace(/^@+/, '');
  value = platform === 'xbox' ? value.replace(/\s+/g, ' ') : value;
  if (platform !== 'xbox' && /\s/.test(value)) return { ok: false, error: meta.inputLabel + ' cannot contain spaces.' };
  if (!value) return { ok: false, error: 'Enter your ' + meta.inputLabel + '.' };
  const rule = GAMING_RULES[platform];
  if (!rule.re.test(value)) return { ok: false, error: rule.error };
  return { ok: true, link: { platform, handle: value, url: socialProfileUrl(platform, value), shareable: shareable !== false } };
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
