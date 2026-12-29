import {
  AvatarConfig,
  DEFAULT_ROOM_LIMIT,
  DEFAULT_ROOM_STYLE,
  Direction8,
  FOUNDER_EARNED_LIKES,
  FOUNDER_STARTER_LIKES,
  PrivateRoom,
  STARTER_LIKES,
  StudioTrack,
  createStarterRoomFurniture,
  ensureOwnedClothingItems,
  resolveAvatarOutfit,
  sanitizeWearableHat,
  SocialLink,
  SocialShareAudience,
  sanitizeSocialAudience,
  sanitizeSocialLinks,
  UiTheme
} from "@studiofeed/shared";
import type { PhoneStyle } from "../components/PhoneFrameModal";

export type AuthProvider = "apple" | "gmail" | "email";
export type ControlMode = "tap" | "joystick";

export interface Friend {
  id: string;
  name: string;
  online: boolean;
  where: string;
}

export interface Report {
  id: string;
  category: string;
  text: string;
  at: number;
}

export interface SaveData {
  avatar: AvatarConfig;
  likes: number;
  earnedLikes: number;
  founderAllPlaques?: boolean;
  ownedClothing: string[];
  /** Owned individual clothes & accessories keys (e.g. "top:hoodie", "hat:snapback", "jewelry:gold-chain"). */
  ownedClothingItems?: string[];
  backpack: Record<string, number>;
  rooms: PrivateRoom[];
  roomSlots: number;
  tracks: StudioTrack[];
  settings: { controlMode: ControlMode; showProximity: boolean; muted: boolean; phoneStyle?: PhoneStyle; uiTheme?: UiTheme };
  friends: Friend[];
  blockedIds: string[];
  /** Locally muted Aura IDs/names (hides their proximity chat bubbles & messages). */
  mutedIds?: string[];
  /** Per-item custom hex colors saved for owned furniture in the Backpack. */
  backpackColors?: Record<string, string>;
  /** Owned wall/floor design keys ("wall:<pattern>" / "floor:<pattern>") bought in the Online Catalogue. */
  ownedRoomDesigns?: string[];
  reports: Report[];
  /** Linked social media accounts (TikTok, Instagram, Apple Music, SoundCloud, Spotify, Snapchat). */
  socialLinks?: SocialLink[];
  /** Who can see & add/follow this account's socials. Default "friends". */
  socialShareAudience?: SocialShareAudience;
}

export interface AccountRecord {
  email: string; // normalized lowercase
  displayName: string;
  provider: AuthProvider;
  isFounder: boolean;
  /** Present only on Chris's verified Founder account (must match the device Founder binding). */
  founderToken?: string;
  needsCharacterSetup: boolean;
  /** New-player room walkthrough finished or skipped. Undefined on legacy accounts = treated as done. */
  walkthroughCompleted?: boolean;
  createdAt: number;
  save: SaveData;
}

export interface VenuePropOverride {
  x: number;
  y: number;
  facing?: Direction8;
}

export type VenueOverridesMap = Record<string, Record<string, VenuePropOverride>>;

export const ACCOUNTS_KEY = "studiofeed.accounts.v1";
export const SESSION_KEY = "studiofeed.session.v1";
export const VENUE_OVERRIDES_KEY = "studiofeed.venueOverrides.v1";
export const FOUNDER_BINDING_KEY = "studiofeed.founderBinding.v1";

/**
 * Founder lock. Founder privileges belong ONLY to Chris's Founder account (Aura "Ovks").
 * The Founder key is never shown in the UI; only its SHA-256 digest is stored here.
 */
const FOUNDER_KEY_SHA256 = "a3e10f24910365ec053ed758241b71735f73a361938205128eb470e843ea620e";

interface FounderBinding {
  email: string;
  /** Random secret generated on Chris's device when Founder access is verified. */
  token: string;
}

function readFounderBinding(): FounderBinding | null {
  try {
    const raw = localStorage.getItem(FOUNDER_BINDING_KEY);
    if (!raw) return null;
    const b = JSON.parse(raw) as FounderBinding;
    return b && typeof b.email === "string" && typeof b.token === "string" ? b : null;
  } catch {
    return null;
  }
}

function writeFounderBinding(b: FounderBinding | null) {
  try {
    if (b) localStorage.setItem(FOUNDER_BINDING_KEY, JSON.stringify(b));
    else localStorage.removeItem(FOUNDER_BINDING_KEY);
  } catch {
    // ignore
  }
}

function randomToken(): string {
  try {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    return Array.from(arr, (x) => x.toString(16).padStart(2, "0")).join("");
  } catch {
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (x) => x.toString(16).padStart(2, "0")).join("");
}

/** True only for the account bound to Chris's verified Founder identity on this device. */
function isBoundFounder(rec: AccountRecord): boolean {
  const b = readFounderBinding();
  if (!b || !rec.founderToken) return false;
  return normalizeEmail(b.email) === normalizeEmail(rec.email) && b.token === rec.founderToken;
}

export const DEFAULT_FRIENDS: Friend[] = [
  { id: "maya", name: "Maya", online: true, where: "Bangkok Sky Market" },
  { id: "devon", name: "Devon", online: true, where: "Berlin Concrete Basement" },
  { id: "sora", name: "Sora", online: true, where: "Ibiza Sunset Terrace" },
  { id: "leo", name: "Leo", online: false, where: "Offline" },
  { id: "priya", name: "Priya", online: true, where: "Budapest Ruin & Sparty" },
  { id: "kai", name: "Kai", online: false, where: "Offline" }
];

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function createInitialSave(opts: {
  email: string;
  displayName: string;
  isFounder: boolean;
}): SaveData {
  const { email, displayName, isFounder } = opts;
  const starterTracks: StudioTrack[] = isFounder
    ? [
        {
          id: "founder-trk-1",
          title: "StudioFeed Anthem",
          authorName: displayName,
          packId: "rap-hiphop",
          bpm: 96,
          durationSec: 24,
          pattern: [
            [true, false, false, false, true, false, false, false, true, false, false, false, true, false, false, false],
            [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false],
            [true, false, true, false, true, false, true, false, true, false, true, false, true, false, true, false],
            [true, false, false, true, false, false, true, false, false, false, true, false, false, true, false, false]
          ],
          createdAt: Date.now() - 86400_000,
          likes: 420_000,
          downvotes: 12
        },
        {
          id: "founder-trk-2",
          title: "Midnight Skyline",
          authorName: displayName,
          packId: "electronic",
          bpm: 118,
          durationSec: 28,
          pattern: [
            [true, false, false, false, true, false, false, false, true, false, false, false, true, false, false, false],
            [false, false, true, false, false, false, true, false, false, false, true, false, false, false, true, false],
            [true, true, false, true, true, true, false, true, true, true, false, true, true, true, false, true],
            [true, false, false, false, false, true, false, false, true, false, false, false, false, true, false, false]
          ],
          createdAt: Date.now() - 43200_000,
          likes: 580_000,
          downvotes: 8
        }
      ]
    : [];

  const starterAvatar: AvatarConfig = {
    displayName,
    gender: isFounder ? "male" : "female",
    clothingId: isFounder ? "m-bomber-gold" : "f-cropped-neon",
    topStyle: isFounder ? "bomber" : "cropped",
    topColor: isFounder ? "#1e293b" : "#9e475c",
    bottomStyle: "joggers",
    bottomColor: "#252c38",
    shoeStyle: isFounder ? "hightops" : "runners",
    shoeColor: "#ece9e2",
    hairStyle: isFounder ? "fade" : "ponytail",
    hairColor: "#241914",
    bodySize: "athletic",
    faceStyle: isFounder ? "cool" : "cheerful",
    skinTone: "#d89b6a"
  };
  const starterPresets = ["m-street-hoodie", "m-bomber-gold", "f-cropped-neon", "f-sunset-dress"];

  return {
    avatar: starterAvatar,
    likes: isFounder ? FOUNDER_STARTER_LIKES : STARTER_LIKES,
    earnedLikes: isFounder ? FOUNDER_EARNED_LIKES : 0,
    founderAllPlaques: isFounder,
    ownedClothing: starterPresets,
    ownedClothingItems: ensureOwnedClothingItems(undefined, starterAvatar, starterPresets),
    backpack: {},
    rooms: [
      {
        id: "starter-studio-loft",
        name: isFounder ? displayName + "'s Founder Loft" : "My Studio Loft",
        shape: "square",
        access: { mode: "open", passcode: "", vipGuestList: [], capacityLimit: 12 },
        furniture: createStarterRoomFurniture(),
        style: { ...DEFAULT_ROOM_STYLE },
        ownerEmail: email,
        ownerName: displayName,
        createdAt: Date.now()
      }
    ],
    roomSlots: DEFAULT_ROOM_LIMIT,
    tracks: starterTracks,
    settings: { controlMode: "tap", showProximity: true, muted: false, phoneStyle: "iphone", uiTheme: "light" },
    friends: DEFAULT_FRIENDS.map((f) => ({ ...f })),
    blockedIds: [],
    reports: []
  };
}

export function hydrateSave(parsed: Partial<SaveData> | undefined, ownerEmail: string, fallbackName: string, isFounder: boolean): SaveData {
  const base = createInitialSave({ email: ownerEmail, displayName: fallbackName, isFounder });
  if (!parsed) return base;
  const mergedAvatar = { ...base.avatar, ...(parsed.avatar ?? {}) };
  // Studio headphones are no longer a wearable accessory: strip legacy saved values.
  if (mergedAvatar.hat !== undefined) mergedAvatar.hat = sanitizeWearableHat(mergedAvatar.hat as string);
  const avatar = parsed.avatar && !parsed.avatar.topStyle
    ? (() => {
        const r = resolveAvatarOutfit({ ...mergedAvatar, topStyle: undefined, topColor: undefined, bottomStyle: undefined, bottomColor: undefined, shoeStyle: undefined, shoeColor: undefined });
        return { ...mergedAvatar, topStyle: r.topStyle, topColor: r.topColor, bottomStyle: r.bottomStyle, bottomColor: r.bottomColor, shoeStyle: r.shoeStyle, shoeColor: r.shoeColor };
      })()
    : mergedAvatar;

  const loadedRooms = (parsed.rooms && parsed.rooms.length > 0 ? parsed.rooms : base.rooms).map((r) => ({
    ...r,
    access: { ...{ mode: "open" as const, passcode: "", vipGuestList: [], capacityLimit: 12 }, ...r.access },
    furniture: r.furniture ?? [],
    style: { ...DEFAULT_ROOM_STYLE, ...(r.style ?? {}) },
    // Removed Penthouse Suite: fall saved penthouse rooms back to the 10 × 10 Square Studio and keep furniture on its floor.
    ...((r.shape as string) === "penthouse"
      ? {
          shape: "square" as const,
          furniture: (r.furniture ?? []).map((f) => ({ ...f, x: Math.max(0, Math.min(9, f.x)), y: Math.max(0, Math.min(9, f.y)) }))
        }
      : {}),
    ownerEmail: r.ownerEmail ?? ownerEmail,
    ownerName: r.ownerName ?? avatar.displayName
  }));

  const hasPcAnywhere =
    loadedRooms.some((r) => r.furniture.some((f) => f.itemId === "studio-desk-pc")) ||
    ((parsed.backpack ?? {})["studio-desk-pc"] ?? 0) > 0;
  if (!hasPcAnywhere && loadedRooms.length > 0) {
    loadedRooms[0] = {
      ...loadedRooms[0],
      furniture: [
        ...loadedRooms[0].furniture,
        { instanceId: "migrated-desk-pc", itemId: "studio-desk-pc", x: 2, y: 1, rotation: 0 }
      ]
    };
  }

  // Legacy starter layout: chair sat off-center against the desk's left corner (back to camera)
  // and both speakers were jammed against the desk. Upgrade untouched starter sets to the
  // spaced layout (centered camera-facing chair, speakers one clear square away).
  for (let ri = 0; ri < loadedRooms.length; ri++) {
    const furn = loadedRooms[ri].furniture;
    const at = (id: string, x: number, y: number, rot: number) =>
      furn.some((f) => f.instanceId === id && f.x === x && f.y === y && (((f.rotation % 4) + 4) % 4) === rot);
    if (
      at("starter-desk-pc", 2, 1, 0) &&
      at("starter-chair-1", 2, 3, 2) &&
      at("starter-spk-1", 1, 1, 0) &&
      at("starter-spk-2", 4, 1, 0)
    ) {
      const fresh = new Map(createStarterRoomFurniture().map((f) => [f.instanceId, f]));
      loadedRooms[ri] = {
        ...loadedRooms[ri],
        furniture: furn.map((f) => {
          const n = fresh.get(f.instanceId);
          return n ? { ...f, x: n.x, y: n.y, rotation: n.rotation } : f;
        })
      };
    }
  }

  return {
    ...base,
    ...parsed,
    avatar,
    likes: typeof parsed.likes === "number" ? Math.max(0, parsed.likes) : base.likes,
    earnedLikes: typeof parsed.earnedLikes === "number" ? Math.max(0, parsed.earnedLikes) : base.earnedLikes,
    founderAllPlaques: isFounder,
    settings: { ...base.settings, ...(parsed.settings ?? {}) },
    friends: Array.isArray(parsed.friends) ? parsed.friends : base.friends,
    blockedIds: Array.isArray(parsed.blockedIds) ? parsed.blockedIds : [],
    backpack: parsed.backpack ?? {},
    tracks: Array.isArray(parsed.tracks) ? parsed.tracks : base.tracks,
    ownedClothingItems: ensureOwnedClothingItems(parsed.ownedClothingItems, avatar, Array.isArray(parsed.ownedClothing) ? parsed.ownedClothing : base.ownedClothing),
    rooms: loadedRooms,
    socialLinks: sanitizeSocialLinks(parsed.socialLinks),
    socialShareAudience: sanitizeSocialAudience(parsed.socialShareAudience)
  };
}


export const FOUNDER_AVATAR_NAME = "Ovks";
export const RESERVED_FOUNDER_NAME = "ovks";
export const AVATAR_NAME_TAKEN_ERROR = "That Aura name is already taken.";

export function normalizeAvatarName(name: string): string {
  return (name ?? "").trim().toLowerCase();
}

export function isAvatarNameTaken(name: string, excludeEmail?: string, isFounder = false): boolean {
  const n = normalizeAvatarName(name);
  if (!n) return false;
  if (n === RESERVED_FOUNDER_NAME && !isFounder) return true;
  const ex = excludeEmail ? normalizeEmail(excludeEmail) : undefined;
  return Object.values(loadAllAccounts()).some(
    (a) => normalizeEmail(a.email) !== ex && (normalizeAvatarName(a.displayName) === n || normalizeAvatarName(a.save?.avatar?.displayName ?? "") === n)
  );
}

export function validateAvatarName(name: string, opts: { excludeEmail?: string; isFounder?: boolean } = {}): string | null {
  const t = (name ?? "").trim();
  if (t.length < 2 || t.length > 24) return "Aura name must be 2–24 characters.";
  if (isAvatarNameTaken(t, opts.excludeEmail, !!opts.isFounder)) return AVATAR_NAME_TAKEN_ERROR;
  return null;
}

export function isFounderAvatarName(name: string): boolean {
  const n = normalizeAvatarName(name);
  return n === RESERVED_FOUNDER_NAME || n === "chris robles";
}

/**
 * Founder lock enforcement (runs on every account load):
 * - Legacy Founder accounts created before the lock (isFounder, Aura named Ovks / Chris Robles,
 *   no binding yet) are migrated into Chris's bound Founder account, so his existing Ovks session stays intact.
 * - Any other account flagged isFounder (e.g. via the old public Founder checkbox) is demoted to a
 *   standard account: founder flag, founder plaques and the 1,000,000-Like founder balance removed.
 * - A non-founder can never keep the reserved Aura name "Ovks".
 */
function enforceFounderLock(all: Record<string, AccountRecord>): boolean {
  let changed = false;
  let binding = readFounderBinding();
  const recs = Object.values(all).filter(Boolean);
  if (!binding) {
    const legacy = recs
      .filter((r) => r.isFounder && (isFounderAvatarName(r.displayName) || isFounderAvatarName(r.save?.avatar?.displayName ?? "")))
      .sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0))[0];
    if (legacy) {
      const token = randomToken();
      legacy.founderToken = token;
      binding = { email: normalizeEmail(legacy.email), token };
      writeFounderBinding(binding);
      changed = true;
    }
  }
  for (const rec of recs) {
    const bound = isBoundFounder(rec);
    if (rec.isFounder && !bound) {
      rec.isFounder = false;
      delete rec.founderToken;
      if (rec.save) {
        rec.save.founderAllPlaques = false;
        if (typeof rec.save.likes === "number" && rec.save.likes > STARTER_LIKES * 10) rec.save.likes = STARTER_LIKES;
        if (typeof rec.save.earnedLikes === "number" && rec.save.earnedLikes >= FOUNDER_EARNED_LIKES) rec.save.earnedLikes = 0;
      }
      changed = true;
    } else if (!rec.isFounder && bound) {
      rec.isFounder = true;
      changed = true;
    }
    if (!rec.isFounder) {
      if (rec.founderToken) { delete rec.founderToken; changed = true; }
      if (rec.save && rec.save.founderAllPlaques) { rec.save.founderAllPlaques = false; changed = true; }
      if (normalizeAvatarName(rec.displayName) === RESERVED_FOUNDER_NAME) {
        rec.displayName = fallbackStandardName(rec, all);
        changed = true;
      }
      if (rec.save?.avatar && normalizeAvatarName(rec.save.avatar.displayName) === RESERVED_FOUNDER_NAME) {
        rec.save.avatar.displayName = rec.displayName;
        changed = true;
      }
    }
  }
  return changed;
}

function fallbackStandardName(rec: AccountRecord, all: Record<string, AccountRecord>): string {
  const base = (rec.email.split("@")[0] || "Aura").slice(0, 20);
  const taken = (n: string) => Object.values(all).some((a) => a !== rec && normalizeAvatarName(a.displayName) === normalizeAvatarName(n));
  let name = base.length >= 2 ? base : "Aura";
  let i = 2;
  while (taken(name) || normalizeAvatarName(name) === RESERVED_FOUNDER_NAME) name = base.slice(0, 20) + i++;
  return name;
}

function migrateFounder(rec: AccountRecord): boolean {
  if (!rec || !rec.isFounder) return false;
  let changed = false;
  if (normalizeAvatarName(rec.displayName) === "chris robles") { rec.displayName = FOUNDER_AVATAR_NAME; changed = true; }
  const av = rec.save?.avatar;
  if (av && normalizeAvatarName(av.displayName) === "chris robles") { av.displayName = FOUNDER_AVATAR_NAME; changed = true; }
  for (const room of (rec.save?.rooms ?? []) as { name: string }[]) {
    if (/^chris robles's founder loft$/i.test(room.name)) { room.name = FOUNDER_AVATAR_NAME + "'s Founder Loft"; changed = true; }
  }
  return changed;
}

export function loadAllAccounts(): Record<string, AccountRecord> {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, AccountRecord>;
    if (!parsed || typeof parsed !== "object") return {};
    let migrated = false;
    for (const rec of Object.values(parsed)) if (migrateFounder(rec)) migrated = true;
    // Studio headphones are no longer wearable: strip legacy saved values from stored accounts.
    for (const rec of Object.values(parsed)) {
      const av = rec?.save?.avatar as (AvatarConfig & { hat?: string }) | undefined;
      if (av && av.hat && sanitizeWearableHat(av.hat) !== av.hat) { av.hat = sanitizeWearableHat(av.hat) ?? "none"; migrated = true; }
    }
    if (enforceFounderLock(parsed)) migrated = true;
    if (migrated) {
      try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(parsed)); } catch { /* ignore */ }
    }
    return parsed;
  } catch {
    return {};
  }
}

function writeAllAccounts(accounts: Record<string, AccountRecord>) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore storage quota errors
  }
}

export function listSavedAccounts(): AccountRecord[] {
  return Object.values(loadAllAccounts()).sort((a, b) => b.createdAt - a.createdAt);
}

export function getCurrentSessionAccount(): AccountRecord | null {
  try {
    const email = localStorage.getItem(SESSION_KEY);
    if (!email) return null;
    const norm = normalizeEmail(email);
    const all = loadAllAccounts();
    const rec = all[norm];
    if (!rec) return null;
    return {
      ...rec,
      save: hydrateSave(rec.save, rec.email, rec.displayName, rec.isFounder)
    };
  } catch {
    return null;
  }
}

export function setCurrentSessionEmail(email: string | null) {
  try {
    if (!email) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, normalizeEmail(email));
  } catch {
    // ignore
  }
}

export function registerAccount(input: {
  email: string;
  displayName: string;
  provider: AuthProvider;
  isFounder?: boolean;
}): { ok: true; account: AccountRecord } | { ok: false; error: string; duplicate?: boolean } {
  const email = normalizeEmail(input.email);
  if (!isValidEmail(email)) {
    return { ok: false, error: "Please enter a valid email address." };
  }
  const all = loadAllAccounts();
  if (all[email]) {
    return {
      ok: false,
      duplicate: true,
      error: "An account with this email already exists — sign in instead."
    };
  }
  // Public registration ALWAYS creates a standard non-Founder account. Founder status can only be
  // granted by verifyFounderAccess() with Chris's Founder key.
  void input.isFounder;
  const isFounder = false;
  const displayName = input.displayName.trim() || email.split("@")[0].slice(0, 24);
  const nameErr = validateAvatarName(displayName, { isFounder });
  if (nameErr) return { ok: false, error: nameErr };
  const account: AccountRecord = {
    email,
    displayName,
    provider: input.provider,
    isFounder,
    needsCharacterSetup: true,
    walkthroughCompleted: false,
    createdAt: Date.now(),
    save: createInitialSave({ email, displayName, isFounder })
  };
  all[email] = account;
  writeAllAccounts(all);
  setCurrentSessionEmail(email);
  return { ok: true, account };
}

export function signInAccount(input: {
  email: string;
}): { ok: true; account: AccountRecord } | { ok: false; error: string; notFound?: boolean } {
  const email = normalizeEmail(input.email);
  if (!isValidEmail(email)) {
    return { ok: false, error: "Please enter a valid email address." };
  }
  const all = loadAllAccounts();
  const rec = all[email];
  if (!rec) {
    return {
      ok: false,
      notFound: true,
      error: "No account found for that email — create an account instead."
    };
  }
  const hydrated: AccountRecord = {
    ...rec,
    save: hydrateSave(rec.save, rec.email, rec.displayName, rec.isFounder)
  };
  setCurrentSessionEmail(email);
  return { ok: true, account: hydrated };
}

export function persistAccountSave(email: string, save: SaveData, extra?: { needsCharacterSetup?: boolean; displayName?: string; walkthroughCompleted?: boolean }) {
  const norm = normalizeEmail(email);
  const all = loadAllAccounts();
  const existing = all[norm];
  if (!existing) return;
  let nextName = extra?.displayName ?? save.avatar.displayName ?? existing.displayName;
  if (validateAvatarName(nextName, { excludeEmail: norm, isFounder: existing.isFounder })) {
    nextName = existing.displayName;
    save = { ...save, avatar: { ...save.avatar, displayName: existing.displayName } };
  }
  all[norm] = {
    ...existing,
    displayName: nextName.trim(),
    needsCharacterSetup: extra?.needsCharacterSetup !== undefined ? extra.needsCharacterSetup : existing.needsCharacterSetup,
    walkthroughCompleted: extra?.walkthroughCompleted !== undefined ? extra.walkthroughCompleted : existing.walkthroughCompleted,
    save
  };
  writeAllAccounts(all);
}

export function loadVenueOverrides(): VenueOverridesMap {
  try {
    const raw = localStorage.getItem(VENUE_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as VenueOverridesMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveVenueOverrides(map: VenueOverridesMap) {
  try {
    localStorage.setItem(VENUE_OVERRIDES_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

/**
 * Founder verification for Chris only. Requires the Founder key. If a Founder account is already
 * bound on this device, the email must match that bound Founder email. On success the account
 * (existing or newly created) becomes the Founder account with Aura name "Ovks".
 */
export async function verifyFounderAccess(input: {
  email: string;
  founderKey: string;
  provider?: AuthProvider;
}): Promise<{ ok: true; account: AccountRecord } | { ok: false; error: string }> {
  const email = normalizeEmail(input.email);
  if (!isValidEmail(email)) return { ok: false, error: "Please enter a valid email address." };
  let digest = "";
  try {
    digest = await sha256Hex((input.founderKey ?? "").trim());
  } catch {
    return { ok: false, error: "Founder verification is unavailable in this browser." };
  }
  if (digest !== FOUNDER_KEY_SHA256) return { ok: false, error: "Founder verification failed." };
  const all = loadAllAccounts();
  const binding = readFounderBinding();
  if (binding && normalizeEmail(binding.email) !== email && all[normalizeEmail(binding.email)]) {
    return { ok: false, error: "Founder verification failed." };
  }
  const token = randomToken();
  let rec = all[email];
  if (rec) {
    rec.isFounder = true;
    rec.founderToken = token;
    rec.displayName = FOUNDER_AVATAR_NAME;
    if (rec.save) {
      rec.save.avatar = { ...rec.save.avatar, displayName: FOUNDER_AVATAR_NAME };
      rec.save.founderAllPlaques = true;
      rec.save.likes = Math.max(rec.save.likes ?? 0, FOUNDER_STARTER_LIKES);
      rec.save.earnedLikes = Math.max(rec.save.earnedLikes ?? 0, FOUNDER_EARNED_LIKES);
      for (const room of rec.save.rooms ?? []) {
        if (room.name === "My Studio Loft") room.name = FOUNDER_AVATAR_NAME + "'s Founder Loft";
        room.ownerName = FOUNDER_AVATAR_NAME;
      }
    }
  } else {
    rec = {
      email,
      displayName: FOUNDER_AVATAR_NAME,
      provider: input.provider ?? "email",
      isFounder: true,
      founderToken: token,
      needsCharacterSetup: true,
      walkthroughCompleted: false,
      createdAt: Date.now(),
      save: createInitialSave({ email, displayName: FOUNDER_AVATAR_NAME, isFounder: true })
    };
  }
  all[email] = rec;
  writeAllAccounts(all);
  writeFounderBinding({ email, token });
  setCurrentSessionEmail(email);
  return { ok: true, account: { ...rec, save: hydrateSave(rec.save, rec.email, rec.displayName, true) } };
}

// ---------- Social links persistence (per account) ----------
export const SOCIAL_FOLLOWS_KEY = "studiofeed.socialFollows.v1";

/** Saves this account's linked socials + privacy audience. Returns the sanitized settings. */
export function persistAccountSocials(
  email: string,
  settings: { socialLinks: SocialLink[]; socialShareAudience: SocialShareAudience }
): { socialLinks: SocialLink[]; socialShareAudience: SocialShareAudience } {
  const clean = {
    socialLinks: sanitizeSocialLinks(settings.socialLinks),
    socialShareAudience: sanitizeSocialAudience(settings.socialShareAudience)
  };
  const norm = normalizeEmail(email);
  const all = loadAllAccounts();
  const existing = all[norm];
  if (existing) {
    all[norm] = { ...existing, save: { ...(existing.save ?? {}), ...clean } as SaveData };
    writeAllAccounts(all);
  }
  return clean;
}

/** "Added ✓ / Following ✓" memory: key `${targetKey}:${platform}` -> timestamp, stored per account. */
export function loadSocialFollows(email: string): Record<string, number> {
  try {
    const raw = localStorage.getItem(SOCIAL_FOLLOWS_KEY);
    const all = raw ? (JSON.parse(raw) as Record<string, Record<string, number>>) : {};
    const mine = all[normalizeEmail(email)];
    return mine && typeof mine === "object" ? mine : {};
  } catch {
    return {};
  }
}

export function saveSocialFollows(email: string, follows: Record<string, number>) {
  try {
    const raw = localStorage.getItem(SOCIAL_FOLLOWS_KEY);
    const all = raw ? (JSON.parse(raw) as Record<string, Record<string, number>>) : {};
    all[normalizeEmail(email)] = follows;
    localStorage.setItem(SOCIAL_FOLLOWS_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}
