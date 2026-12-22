import {
  AvatarConfig,
  PlaqueMilestone,
  getUnlockedPlaques,
  SocialLink,
  SocialPlatform,
  SocialShareAudience,
  parseSocialInput,
  sanitizeSocialAudience,
  sanitizeSocialLinks
} from "@studiofeed/shared";
import type { AccountRecord, Friend, SaveData } from "../auth/accountStore";
import type { WorldNpc } from "./WorldLayouts";

export interface PublicTrackSummary {
  id: string;
  title: string;
  genre: string;
  likes: number;
  downvotes: number;
}

export interface PublicPlayerProfile {
  id: string;
  displayName: string;
  where: string;
  avatar: AvatarConfig;
  isFounder?: boolean;
  isSelf?: boolean;
  isFriend?: boolean;
  friendsCount: number;
  totalTrackLikes: number;
  tracks: PublicTrackSummary[];
  unlockedPlaques: PlaqueMilestone[];
  socialLinks?: SocialLink[];
  socialShareAudience?: SocialShareAudience;
}

function mkSocials(entries: [SocialPlatform, string, boolean?][]): SocialLink[] {
  const out: SocialLink[] = [];
  for (const [platform, handle, shareable] of entries) {
    const r = parseSocialInput(platform, handle, shareable !== false);
    if (r.ok) out.push(r.link);
  }
  return out;
}

/** Sample Auras across venues: a realistic mix of linked socials and all 3 privacy settings. */
const PRESET_SOCIALS: Record<string, { audience: SocialShareAudience; links: SocialLink[] }> = {
  maya: { audience: "everyone", links: mkSocials([["tiktok", "maya.beats"], ["instagram", "mayamakesmusic"], ["soundcloud", "mayasounds"], ["snapchat", "maya_snaps", false], ["twitch", "mayabeats_live"], ["xbox", "Maya Beats"], ["psn", "MayaBeats_PS"]]) },
  devon: { audience: "friends", links: mkSocials([["soundcloud", "devonconcrete"], ["tiktok", "devon.dj"], ["appleMusic", "devon.berlin.dj"], ["steam", "devonconcrete"], ["twitch", "devon_dj"]]) },
  sora: { audience: "private", links: mkSocials([["instagram", "sora.sunset"], ["spotify", "sorasunset"]]) },
  leo: { audience: "friends", links: mkSocials([["instagram", "leo.vinyl"], ["snapchat", "leo_brooklyn"], ["soundcloud", "leogroove", false]]) },
  priya: { audience: "everyone", links: mkSocials([["spotify", "artist/priyastudio"], ["appleMusic", "priya.budapest"], ["instagram", "priya.thermal"]]) },
  kai: { audience: "private", links: mkSocials([["tiktok", "kai.lofi"]]) },
  nia: { audience: "everyone", links: mkSocials([["tiktok", "nia.waves"], ["snapchat", "niawaves"], ["steam", "76561198012345678"], ["psn", "NiaWaves-77"], ["xbox", "NiaWaves"]]) },
  marco: { audience: "friends", links: mkSocials([["soundcloud", "marco.rio"], ["instagram", "marco.rio"]]) },
  amara: { audience: "everyone", links: mkSocials([["instagram", "amara.lagos"], ["spotify", "amara.lagos"], ["tiktok", "amara.afro"], ["twitch", "amara_afrobeats"], ["xbox", "Amara Lagos"]]) }
};

function socialsForName(name: string, seedKey: string): { socialLinks: SocialLink[]; socialShareAudience: SocialShareAudience } {
  const preset = PRESET_SOCIALS[name.toLowerCase()] ?? PRESET_SOCIALS[seedKey.toLowerCase()];
  if (preset) return { socialLinks: preset.links, socialShareAudience: preset.audience };
  const h = hashString(name + ":socials:" + seedKey);
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 14) || "aura";
  const audiences: SocialShareAudience[] = ["everyone", "friends", "everyone", "private", "friends"];
  const audience = audiences[h % audiences.length];
  const pool: SocialPlatform[] = ["tiktok", "instagram", "soundcloud", "snapchat", "appleMusic", "spotify"];
  const count = 1 + (h % 3);
  const entries: [SocialPlatform, string, boolean?][] = [];
  for (let i = 0; i < count; i++) {
    const platform = pool[(h >> (i * 3 + 2)) % pool.length];
    if (entries.some(([p]) => p === platform)) continue;
    entries.push([platform, slug + (platform === "soundcloud" ? "" : ".music"), (h >> (i + 9)) % 4 !== 0]);
  }
  return { socialLinks: mkSocials(entries), socialShareAudience: audience };
}

interface PresetProfileSeed {
  friendsCount: number;
  avatar: AvatarConfig;
  tracks: PublicTrackSummary[];
}

const PRESET_PROFILES: Record<string, PresetProfileSeed> = {
  maya: {
    friendsCount: 284,
    avatar: {
      displayName: "Maya",
      gender: "female",
      clothingId: "f-cropped-neon",
      topStyle: "cropped",
      topColor: "#ec4899",
      bottomStyle: "wideleg",
      bottomColor: "#1e293b",
      shoeStyle: "platform",
      shoeColor: "#f8fafc",
      hairStyle: "wavy",
      hairColor: "#241914",
      bodySize: "athletic",
      faceStyle: "friendly",
      skinTone: "#d89b6a"
    },
    tracks: [
      { id: "maya-t1", title: "Silom Lantern Bounce", genre: "Rap / Hip-Hop", likes: 312_400, downvotes: 14 },
      { id: "maya-t2", title: "Midnight Tuk-Tuk", genre: "Pop", likes: 245_800, downvotes: 9 },
      { id: "maya-t3", title: "Skyline Echoes", genre: "Chill Lo-Fi", likes: 88_250, downvotes: 3 }
    ]
  },
  devon: {
    friendsCount: 540,
    avatar: {
      displayName: "Devon",
      gender: "male",
      clothingId: "m-street-hoodie",
      topStyle: "hoodie",
      topColor: "#0f172a",
      bottomStyle: "cargo",
      bottomColor: "#334155",
      shoeStyle: "hightops",
      shoeColor: "#22d3ee",
      hairStyle: "fade",
      hairColor: "#18181b",
      bodySize: "broad",
      faceStyle: "cool",
      skinTone: "#8d5524"
    },
    tracks: [
      { id: "devon-t1", title: "48H Concrete Sub", genre: "Electronic / House", likes: 684_000, downvotes: 21 },
      { id: "devon-t2", title: "Steel Catwalk 132", genre: "Electronic / House", likes: 412_500, downvotes: 16 }
    ]
  },
  sora: {
    friendsCount: 162,
    avatar: {
      displayName: "Sora",
      gender: "female",
      clothingId: "f-sunset-dress",
      topStyle: "linen",
      topColor: "#fb923c",
      bottomStyle: "skirt",
      bottomColor: "#f8fafc",
      shoeStyle: "slides",
      shoeColor: "#fde68a",
      hairStyle: "bob",
      hairColor: "#1e1b4b",
      bodySize: "slim",
      faceStyle: "dreamy",
      skinTone: "#f1c27d"
    },
    tracks: [
      { id: "sora-t1", title: "Balearic Horizon", genre: "Electronic / House", likes: 194_300, downvotes: 5 },
      { id: "sora-t2", title: "Golden Hour Terrace", genre: "Pop", likes: 128_900, downvotes: 4 }
    ]
  },
  leo: {
    friendsCount: 118,
    avatar: {
      displayName: "Leo",
      gender: "male",
      clothingId: "m-bomber-gold",
      topStyle: "bomber",
      topColor: "#b45309",
      bottomStyle: "jeans",
      bottomColor: "#1e3a5f",
      shoeStyle: "sneakers",
      shoeColor: "#f8fafc",
      hairStyle: "slick",
      hairColor: "#452414",
      bodySize: "athletic",
      faceStyle: "classic",
      skinTone: "#e0ac69"
    },
    tracks: [
      { id: "leo-t1", title: "Brooklyn Vinyl Groove", genre: "R&B / Soul", likes: 74_200, downvotes: 2 },
      { id: "leo-t2", title: "Subway Brass", genre: "Rap / Hip-Hop", likes: 51_600, downvotes: 3 }
    ]
  },
  priya: {
    friendsCount: 315,
    avatar: {
      displayName: "Priya",
      gender: "female",
      clothingId: "f-cropped-neon",
      topStyle: "blazer",
      topColor: "#0d9488",
      bottomStyle: "trousers",
      bottomColor: "#0f172a",
      shoeStyle: "chelsea",
      shoeColor: "#18181b",
      hairStyle: "long",
      hairColor: "#1c1917",
      bodySize: "curvy",
      faceStyle: "expressive",
      skinTone: "#c68642"
    },
    tracks: [
      { id: "priya-t1", title: "Thermal Mist", genre: "Electronic / House", likes: 289_500, downvotes: 7 },
      { id: "priya-t2", title: "Courtyard String Lights", genre: "Indie / Alt", likes: 234_100, downvotes: 6 }
    ]
  },
  kai: {
    friendsCount: 94,
    avatar: {
      displayName: "Kai",
      gender: "male",
      clothingId: "m-street-hoodie",
      topStyle: "tee",
      topColor: "#38bdf8",
      bottomStyle: "shorts",
      bottomColor: "#1e293b",
      shoeStyle: "runners",
      shoeColor: "#ffffff",
      hairStyle: "afro",
      hairColor: "#18181b",
      bodySize: "slim",
      faceStyle: "friendly",
      skinTone: "#8d5524"
    },
    tracks: [
      { id: "kai-t1", title: "Canal Bridge Drift", genre: "Chill Lo-Fi", likes: 43_800, downvotes: 1 },
      { id: "kai-t2", title: "Orange Street Pulse", genre: "Pop", likes: 29_400, downvotes: 2 }
    ]
  }
};

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const TRACK_ADJECTIVES = ["Neon", "Velvet", "Midnight", "Electric", "Golden", "Sub-Bass", "Sunset", "Rooftop", "Analog", "Pulse"];
const TRACK_NOUNS = ["Bounce", "Mirage", "Session", "Groove", "Anthem", "Vibe", "Horizon", "Rhythm", "Skyline", "Frequency"];
const TRACK_GENRES = ["Rap / Hip-Hop", "Pop", "Electronic / House", "R&B / Soul", "Indie / Alt", "Chill Lo-Fi"];

export function buildFriendProfile(friend: Friend, isFriend = true): PublicPlayerProfile {
  const key = friend.id.toLowerCase();
  const preset = PRESET_PROFILES[key] ?? PRESET_PROFILES[friend.name.toLowerCase()];
  if (preset) {
    const totalTrackLikes = preset.tracks.reduce((sum, t) => sum + Math.max(0, t.likes), 0);
    return {
      id: friend.id,
      displayName: friend.name,
      where: friend.where,
      avatar: { ...preset.avatar, displayName: friend.name },
      isFriend,
      friendsCount: preset.friendsCount,
      totalTrackLikes,
      tracks: preset.tracks,
      unlockedPlaques: getUnlockedPlaques(totalTrackLikes, preset.friendsCount, false),
      ...socialsForName(friend.name, friend.id)
    };
  }
  return buildNpcProfileFromSeed(friend.id, friend.name, friend.where, PRESET_PROFILES.maya.avatar, isFriend);
}

export function buildNpcProfile(npc: WorldNpc, where: string, isFriend: boolean): PublicPlayerProfile {
  const key = npc.avatar.displayName.toLowerCase();
  const preset = PRESET_PROFILES[key] ?? PRESET_PROFILES[npc.id.toLowerCase()];
  if (preset) {
    const totalTrackLikes = preset.tracks.reduce((sum, t) => sum + Math.max(0, t.likes), 0);
    return {
      id: npc.id,
      displayName: npc.avatar.displayName,
      where,
      avatar: npc.avatar,
      isFriend,
      friendsCount: preset.friendsCount,
      totalTrackLikes,
      tracks: preset.tracks,
      unlockedPlaques: getUnlockedPlaques(totalTrackLikes, preset.friendsCount, false),
      ...socialsForName(npc.avatar.displayName, npc.id)
    };
  }
  return buildNpcProfileFromSeed(npc.id, npc.avatar.displayName, where, npc.avatar, isFriend);
}

function buildNpcProfileFromSeed(
  id: string,
  displayName: string,
  where: string,
  avatar: AvatarConfig,
  isFriend: boolean
): PublicPlayerProfile {
  const h = hashString(displayName + ":" + id);
  const friendsCount = 24 + (h % 640);
  const trackCount = 2 + (h % 3);
  const tracks: PublicTrackSummary[] = [];
  for (let i = 0; i < trackCount; i++) {
    const th = hashString(id + "-trk-" + i);
    const adj = TRACK_ADJECTIVES[th % TRACK_ADJECTIVES.length];
    const noun = TRACK_NOUNS[(th >> 4) % TRACK_NOUNS.length];
    const genre = TRACK_GENRES[(th >> 8) % TRACK_GENRES.length];
    const likes = 1_200 + (th % 280_000);
    const downvotes = th % 18;
    tracks.push({
      id: id + "-t-" + i,
      title: adj + " " + noun,
      genre,
      likes,
      downvotes
    });
  }
  const totalTrackLikes = tracks.reduce((sum, t) => sum + Math.max(0, t.likes), 0);
  return {
    id,
    displayName,
    where,
    avatar: { ...avatar, displayName },
    isFriend,
    friendsCount,
    totalTrackLikes,
    tracks,
    unlockedPlaques: getUnlockedPlaques(totalTrackLikes, friendsCount, false),
    ...socialsForName(displayName, id)
  };
}

export function getCombinedTrackLikes(save: SaveData): number {
  const fromTracks = save.tracks.reduce((sum, t) => sum + Math.max(0, t.likes ?? 0), 0);
  return Math.max(fromTracks, save.earnedLikes);
}

export function buildSelfProfile(
  account: AccountRecord,
  save: SaveData,
  where: string
): PublicPlayerProfile {
  const activeFriends = save.friends.filter(
    (f) => !save.blockedIds.includes(f.id) && !save.blockedIds.includes(f.name.toLowerCase())
  ).length;
  const tracks: PublicTrackSummary[] = save.tracks.map((t) => ({
    id: t.id,
    title: t.title,
    genre: t.packId,
    likes: Math.max(0, t.likes ?? 0),
    downvotes: t.downvotes ?? 0
  }));
  const totalTrackLikes = getCombinedTrackLikes(save);
  return {
    id: "self",
    displayName: save.avatar.displayName,
    where,
    avatar: save.avatar,
    isFounder: account.isFounder,
    isSelf: true,
    friendsCount: activeFriends,
    totalTrackLikes,
    tracks,
    unlockedPlaques: getUnlockedPlaques(save.earnedLikes, activeFriends, save.founderAllPlaques),
    socialLinks: sanitizeSocialLinks(save.socialLinks),
    socialShareAudience: sanitizeSocialAudience(save.socialShareAudience)
  };
}
