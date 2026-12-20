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
  resolveAvatarOutfit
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
  backpack: Record<string, number>;
  rooms: PrivateRoom[];
  roomSlots: number;
  tracks: StudioTrack[];
  settings: { controlMode: ControlMode; showProximity: boolean; muted: boolean; phoneStyle?: PhoneStyle };
  friends: Friend[];
  blockedIds: string[];
  reports: Report[];
}

export interface AccountRecord {
  email: string; // normalized lowercase
  displayName: string;
  provider: AuthProvider;
  isFounder: boolean;
  needsCharacterSetup: boolean;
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

  return {
    avatar: {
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
      faceStyle: isFounder ? "cool" : "friendly",
      skinTone: "#d89b6a"
    },
    likes: isFounder ? FOUNDER_STARTER_LIKES : STARTER_LIKES,
    earnedLikes: isFounder ? FOUNDER_EARNED_LIKES : 0,
    founderAllPlaques: isFounder,
    ownedClothing: ["m-street-hoodie", "m-bomber-gold", "f-cropped-neon", "f-sunset-dress"],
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
    settings: { controlMode: "tap", showProximity: true, muted: false, phoneStyle: "iphone" },
    friends: DEFAULT_FRIENDS.map((f) => ({ ...f })),
    blockedIds: [],
    reports: []
  };
}

export function hydrateSave(parsed: Partial<SaveData> | undefined, ownerEmail: string, fallbackName: string, isFounder: boolean): SaveData {
  const base = createInitialSave({ email: ownerEmail, displayName: fallbackName, isFounder });
  if (!parsed) return base;
  const mergedAvatar = { ...base.avatar, ...(parsed.avatar ?? {}) };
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

  return {
    ...base,
    ...parsed,
    avatar,
    likes: typeof parsed.likes === "number" ? Math.max(0, parsed.likes) : base.likes,
    earnedLikes: typeof parsed.earnedLikes === "number" ? Math.max(0, parsed.earnedLikes) : base.earnedLikes,
    founderAllPlaques: isFounder || !!parsed.founderAllPlaques,
    settings: { ...base.settings, ...(parsed.settings ?? {}) },
    friends: Array.isArray(parsed.friends) ? parsed.friends : base.friends,
    blockedIds: Array.isArray(parsed.blockedIds) ? parsed.blockedIds : [],
    backpack: parsed.backpack ?? {},
    tracks: Array.isArray(parsed.tracks) ? parsed.tracks : base.tracks,
    rooms: loadedRooms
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
  const isFounder = Boolean(input.isFounder) || isFounderAvatarName(input.displayName);
  let displayName = input.displayName.trim() || (isFounder ? FOUNDER_AVATAR_NAME : email.split("@")[0].slice(0, 24));
  if (isFounder && normalizeAvatarName(displayName) === "chris robles") displayName = FOUNDER_AVATAR_NAME;
  const nameErr = validateAvatarName(displayName, { isFounder });
  if (nameErr) return { ok: false, error: nameErr };
  const account: AccountRecord = {
    email,
    displayName,
    provider: input.provider,
    isFounder,
    needsCharacterSetup: true,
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

export function persistAccountSave(email: string, save: SaveData, extra?: { needsCharacterSetup?: boolean; displayName?: string }) {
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
