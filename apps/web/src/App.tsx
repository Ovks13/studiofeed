import { AvatarNameInput } from "./components/AvatarNameInput";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ANNOUNCEMENTS,
  AvatarConfig,
  BODY_SIZES,
  BOTTOM_CATALOG,
  CLOTHING_CATALOG,
  WardrobeCategory,
  clothingItemKey,
  ensureOwnedClothingItems,
  CLOTHING_COLOR_SWATCHES,
  SHOE_CATALOG,
  TOP_CATALOG,
  resolveAvatarOutfit,
  CharacterAction,
  EmoteId,
  VoteBadge,
  ChatMessage,
  DEFAULT_ROOM_LIMIT,
  DEFAULT_ROOM_STYLE,
  DOWNVOTE_CUTOFF,
  Direction8,
  EXTRA_ROOM_SLOT_COST,
  PENTHOUSE_UNLOCK_COST,
  isTableSurfaceItem,
  isTabletopPropItem,
  FLOOR_PATTERNS,
  FloorPatternId,
  PLAQUE_MILESTONES,
  ROOM_FLOOR_SWATCHES,
  ROOM_WALL_SWATCHES,
  RoomStyle,
  STARTER_LIKES,
  WALL_PATTERNS,
  WallPatternId,
  createStarterRoomFurniture,
  getUnlockedPlaques,
  FACE_STYLES,
  FACIAL_HAIR_STYLES,
  JEWELRY_CATALOG,
  GLASSES_CATALOG,
  HAT_CATALOG,
  FURNITURE_CATALOG,
  FurnitureCategory,
  FurnitureStyle,
  HAIR_COLORS,
  getHairStylesForGender,
  MUSIC_PACKS,
  MusicPackId,
  PROXIMITY_MAX_UNITS,
  PrivateRoom,
  ROOM_ACCESS_LABELS,
  ROOM_SHAPES,
  RoomAccessMode,
  RoomShapeId,
  SKIN_TONES,
  StudioTrack,
  TRACK_MAX_SECONDS,
  DEFAULT_VENUE_ID,
  VENUES,
  VenueId,
  resolveVenueId,
  gridDistance,
  isWithinProximity,
  vectorToDirection8,
  SocialLink,
  SocialPlatform,
  socialHandleLabel,
  SocialSettings,
  sanitizeSocialAudience,
  sanitizeSocialLinks,
  socialPlatformMeta,
  getFurnitureCenterOffset,
  getFurnitureFootprintTiles
} from "@studiofeed/shared";
import { buildPrivateRoomLayout, buildVenueLayout, SceneLayout, VenueProp, WorldNpc } from "./data/WorldLayouts";
import {
  AccountRecord,
  DEFAULT_FRIENDS,
  Friend,
  SaveData,
  VenueOverridesMap,
  getCurrentSessionAccount,
  loadVenueOverrides,
  persistAccountSave,
  saveVenueOverrides,
  setCurrentSessionEmail,
  loadSocialFollows,
  saveSocialFollows
} from "./auth/accountStore";
import { SocialLinksApp } from "./components/SocialLinksApp";
import { SocialFollowList } from "./components/SocialFollowList";
import { notifySocialFollow, openSocialUrl, socialFollowKey, syncSocialLinksToServer } from "./utils/socials";
import { LoginGate } from "./components/LoginGate";
import { PlayerProfileModal } from "./components/PlayerProfileModal";
import {
  PublicPlayerProfile,
  buildFriendProfile,
  buildNpcProfile,
  buildSelfProfile,
  getCombinedTrackLikes
} from "./data/PlayerProfiles";
import { findPath8, tileKey } from "./engine/Pathfinding";
import { ThreeSceneRenderer } from "./engine/ThreeSceneRenderer";
import { getFurnitureSprite, getLoadedSpriteSize, getSpriteImageSource, isSpriteFurniture } from "./engine/SpriteAssetLoader";
import { AvatarPreview3D } from "./components/AvatarPreview3D";
import { AvatarCustomizerModal } from "./components/AvatarCustomizerModal";
import {
  drawAvatarPreview,
  drawFurnitureThumbnail,
  gridToWorld,
  renderScene,
  getDoorGeometry,
  screenDirToGrid,
  worldToGrid,
  RenderCharacter,
  RenderOptions,
  shade,
  TILE_W,
  TILE_H
} from "./engine/IsoRenderer";
import { musicEngine } from "./audio/MusicEngine";
import { GlobalWorldMap, NavAuraEntry } from "./components/GlobalWorldMap";
import { BackpackModal } from "./components/BackpackModal";
import { PhoneAppId, PhoneFrameModal, PhoneStyle } from "./components/PhoneFrameModal";
import { DmThreads, loadThreads, MessengerApp, npcReply, saveThreads } from "./components/MessengerApp";
import { FurnitureStoreApp } from "./components/FurnitureStoreApp";
import { ClothesCatalogueApp } from "./components/ClothesCatalogueApp";
import { FeedApp } from "./components/FeedApp";
import { RoomWalkthroughOverlay, type WalkthroughTarget } from "./components/RoomWalkthroughOverlay";
import { FURNITURE_COLOR_SWATCHES, sanitizeHexColor } from "./data/FurnitureColors";
import {
  Backpack,
  Ban,
  Link2,
  Palette,
  RotateCcw,
  Globe2,
  HelpCircle,
  Heart,
  Map as MapIcon,
  MapPin,
  ShieldCheck,
  UserX,
  MessageCircle,
  Music,
  Phone,
  Send,
  Settings,
  ShoppingBag,
  Smartphone,
  ThumbsDown,
  ThumbsUp,
  Users,
  Volume2,
  VolumeX,
  X,
  RotateCw,
  Move,
  PackageOpen,
  Trash2,
  Play,
  Square as StopIcon,
  Save,
  Radio,
  Lock,
  DoorOpen,
  Plus,
  Monitor,
  Bell,
  Paintbrush,
  Award,
  Crown,
  LogOut,
  User,
  Headphones,
  Sun,
  Moon
} from "lucide-react";

// ---------------------------------------------------------------- types & persistence
type Location = { kind: "venue"; venueId: VenueId } | { kind: "private"; roomId: string };

const FRIENDS: Friend[] = DEFAULT_FRIENDS;

const FRIEND_SHOWCASE_ROOMS: PrivateRoom[] = [
  {
    id: "visit-maya-loft",
    name: "Maya's Skyline Studio (Visit)",
    shape: "square",
    access: { mode: "open", passcode: "", vipGuestList: [], capacityLimit: 12 },
    furniture: [
      { instanceId: "maya-pc", itemId: "studio-desk-pc", x: 2, y: 1, rotation: 0 },
      { instanceId: "maya-sofa", itemId: "couch-modern", x: 6, y: 3, rotation: 2 },
      { instanceId: "maya-chair", itemId: "chair-modern", x: 3, y: 5, rotation: 1 },
      { instanceId: "maya-spk-1", itemId: "speaker-modern", x: 1, y: 1, rotation: 0 },
      { instanceId: "maya-spk-2", itemId: "speaker-modern", x: 4, y: 1, rotation: 0 },
      { instanceId: "maya-plant", itemId: "plant-mid", x: 8, y: 2, rotation: 0 }
    ],
    style: { wallColor: "#4e395e", wallPattern: "wood-slats", floorColor: "#353c4a", floorPattern: "herringbone" },
    ownerEmail: "maya@studiofeed.fm",
    ownerName: "Maya",
    createdAt: 1700000000000
  }
];

const MOVABLE_VENUE_PROP_KINDS = new Set<VenueProp["kind"]>(["lounge", "table", "speaker", "lamp", "plant", "palm"]);

function labelForVenueProp(p: VenueProp): string {
  if (p.label) return p.label;
  switch (p.kind) {
    case "lounge":
      return p.seat === "couch" ? "Venue Sofa" : p.seat === "lounger" ? "Beach Lounger" : p.seat === "chair" ? "Venue Chair" : "VIP Lounge Seat";
    case "table":
      return "Lounge Table";
    case "speaker":
      return "Stage Speaker";
    case "lamp":
      return "Venue Lamp";
    case "plant":
      return "Venue Plant";
    case "palm":
      return "Venue Palm";
    default:
      return "Venue Prop";
  }
}

const ROTATE_DIR_CW: Record<Direction8, Direction8> = {
  N: "E",
  NE: "SE",
  E: "S",
  SE: "SW",
  S: "W",
  SW: "NW",
  W: "N",
  NW: "NE"
};

const FURN_BY_ID = new Map(FURNITURE_CATALOG.map((f) => [f.id, f]));
const FLOOR_DECALS = new Set(FURNITURE_CATALOG.filter((f) => f.isFloorDecal).map((f) => f.id));
const ACCESS_MODES: RoomAccessMode[] = ["open", "friends", "passcode", "doorbell", "vip"];

function uid(prefix: string) {
  return prefix + "-" + Math.random().toString(36).slice(2, 8);
}

function emptyPattern(): boolean[][] {
  return Array.from({ length: 4 }, () => Array.from({ length: 16 }, () => false));
}

function clonePattern(p: boolean[][]): boolean[][] {
  return p.map((row) => [...row]);
}

interface LiveTrack {
  track: StudioTrack;
  startedAt: number;
  upvotes: number;
  downvotes: number;
  myVote: "up" | "down" | null;
  where: string;
}

interface Bubble {
  id: string;
  text: string;
  createdAt: number;
  until: number;
}

interface DoorbellReq {
  id: string;
  name: string;
}

// ---------------------------------------------------------------- small components
function AvatarPreview({ avatar, facing = "S", className, studioPc = false }: { avatar: AvatarConfig; facing?: Direction8; className?: string; studioPc?: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (ref.current) drawAvatarPreview(ref.current, avatar, facing, studioPc);
  }, [avatar, facing, studioPc]);
  return <canvas ref={ref} className={className ?? "avatar-preview"} />;
}

function ClosetHangerIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 6a2 2 0 1 0-2-2" />
      <path d="M12 6v2.2" />
      <path d="M12 8.2 3.6 15.2A1.8 1.8 0 0 0 4.7 18.5h14.6a1.8 1.8 0 0 0 1.1-3.3L12 8.2z" />
    </svg>
  );
}

function Modal({ title, icon, onClose, children, tabs, phone, wide, studioDock }: { title: React.ReactNode; icon?: React.ReactNode; onClose: () => void; children: React.ReactNode; tabs?: React.ReactNode; phone?: boolean; wide?: boolean; studioDock?: boolean }) {
  return (
    <div className={"modal-backdrop" + (studioDock ? " studio-dock-backdrop" : "")} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={"modal-card" + (phone ? " phone-frame" : "") + (wide ? " modal-wide" : "") + (studioDock ? " studio-dock-card" : "")} role="dialog" aria-modal="true">
        <div className="modal-header">
          <div className="modal-title">{icon}{title}</div>
          <button className="modal-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {tabs}
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

/** The user's own primary private room: their starter Studio Loft (Founder Loft for Ovks) if they still own it, else their first owned room. */
function primaryOwnedRoomId(s: SaveData, email: string): string | null {
  const me = email.toLowerCase();
  const owned = s.rooms.filter((r) => !r.ownerEmail || r.ownerEmail.toLowerCase() === me);
  const pool = owned.length > 0 ? owned : s.rooms;
  const starter = pool.find((r) => r.id === "starter-studio-loft");
  return starter?.id ?? pool[0]?.id ?? null;
}

/** Every login / page load starts in the user's own Private Room (public venues only via explicit invite links or in-game travel). */
function defaultStartLocation(s: SaveData, email: string): Location {
  const roomId = primaryOwnedRoomId(s, email);
  return roomId ? { kind: "private", roomId } : { kind: "venue", venueId: DEFAULT_VENUE_ID };
}

// ---------------------------------------------------------------- App
export default function App() {
  const [account, setAccount] = useState<AccountRecord | null>(() => getCurrentSessionAccount());

  if (!account) {
    return <LoginGate onAuthenticated={(acc) => setAccount(acc)} />;
  }

  return (
    <StudioFeedWorld
      key={account.email}
      account={account}
      onSignOut={() => {
        setCurrentSessionEmail(null);
        setAccount(null);
      }}
    />
  );
}

function StudioFeedWorld({
  account,
  onSignOut
}: {
  account: AccountRecord;
  onSignOut: () => void;
}) {
  const [save, setSave] = useState<SaveData>(() => account.save);
  const saveRef = useRef(save);
  saveRef.current = save;
  const isFounder = account.isFounder;

  const [characterSetupOpen, setCharacterSetupOpen] = useState<boolean>(() => Boolean(account.needsCharacterSetup));
  const [walkthroughCompleted, setWalkthroughCompleted] = useState<boolean>(() => account.walkthroughCompleted !== false);
  const [walkthroughOpen, setWalkthroughOpen] = useState<boolean>(() => !account.needsCharacterSetup && account.walkthroughCompleted === false);
  const [wtTarget, setWtTarget] = useState<WalkthroughTarget>(null);
  const [profileModal, setProfileModal] = useState<PublicPlayerProfile | null>(null);

  const [venueOverrides, setVenueOverrides] = useState<VenueOverridesMap>(() => loadVenueOverrides());
  const venueOverridesRef = useRef(venueOverrides);
  venueOverridesRef.current = venueOverrides;

  const [selectedVenuePropId, setSelectedVenuePropId] = useState<string | null>(null);
  const selectedVenuePropRef = useRef<string | null>(null);
  selectedVenuePropRef.current = selectedVenuePropId;

  const [movingVenuePropId, setMovingVenuePropId] = useState<string | null>(null);
  const movingVenuePropRef = useRef<string | null>(null);
  movingVenuePropRef.current = movingVenuePropId;

  const [location, setLocation] = useState<Location>(() => defaultStartLocation(account.save, account.email));
  const locationRef = useRef(location);
  locationRef.current = location;

  const [modal, setModal] = useState<null | "backpack" | "closet" | "phone" | "world" | "help" | "studio" | "settings" | "plaques">(null);
  const [paintPanelOpen, setPaintPanelOpen] = useState(false);
  const [catalogueStart, setCatalogueStart] = useState<"walls" | "first">("first");
  const [catalogueNonce, setCatalogueNonce] = useState(0);
  const [phoneApp, setPhoneApp] = useState<PhoneAppId>("home");
  const [socialFocus, setSocialFocus] = useState<SocialPlatform | null>(null);
  const [socialFollows, setSocialFollows] = useState<Record<string, number>>({});
  const [dmState, setDmState] = useState<{ threads: DmThreads; unread: Record<string, number> }>(() => {
    const loaded = loadThreads(save.friends);
    return { threads: loaded.threads, unread: loaded.unread };
  });
  const [activeDmFriendId, setActiveDmFriendId] = useState<string | null>(null);
  const activeDmRef = useRef<string | null>(null);
  activeDmRef.current = activeDmFriendId;
  const phoneAppRef = useRef<PhoneAppId>(phoneApp);
  phoneAppRef.current = phoneApp;
  const modalRef = useRef(modal);
  modalRef.current = modal;

  useEffect(() => {
    saveThreads(dmState.threads, dmState.unread);
  }, [dmState]);

  const openDmThread = (friendId: string) => {
    setActiveDmFriendId(friendId);
    setPhoneApp("text");
    setModal("phone");
    setDmState((prev) => {
      if (!prev.unread[friendId]) return prev;
      const nextUnread = { ...prev.unread };
      delete nextUnread[friendId];
      return { ...prev, unread: nextUnread };
    });
  };

  const sendDm = (friendId: string, text: string) => {
    const friend = saveRef.current.friends.find((f) => f.id === friendId);
    if (!friend) return;
    const msgId = uid("dm");
    const now = Date.now();
    let turnCount = 1;
    setDmState((prev) => {
      const existing = prev.threads[friendId] ?? [];
      turnCount = existing.length + 1;
      const nextThreads: DmThreads = {
        ...prev.threads,
        [friendId]: [...existing, { id: msgId, from: "me", text, at: now, status: "sent" }]
      };
      return { ...prev, threads: nextThreads };
    });
    const delay = 950 + Math.round(Math.random() * 550);
    window.setTimeout(() => {
      const currentFriend = saveRef.current.friends.find((f) => f.id === friendId);
      if (!currentFriend) return;
      if (saveRef.current.blockedIds.includes(friendId) || saveRef.current.blockedIds.includes(currentFriend.name.toLowerCase())) {
        return;
      }
      const replyText = npcReply(currentFriend, text, turnCount);
      const isViewing = modalRef.current === "phone" && phoneAppRef.current === "text" && activeDmRef.current === friendId;
      setDmState((prev) => {
        const list = (prev.threads[friendId] ?? []).map((m) =>
          m.id === msgId ? { ...m, status: "read" as const } : m
        );
        const nextThreads: DmThreads = {
          ...prev.threads,
          [friendId]: [...list, { id: uid("dm"), from: "them", text: replyText, at: Date.now() }]
        };
        const nextUnread = { ...prev.unread };
        if (!isViewing) {
          nextUnread[friendId] = (nextUnread[friendId] ?? 0) + 1;
        }
        return { threads: nextThreads, unread: nextUnread };
      });
    }, delay);
  };

  const deleteDmThread = (friendId: string) => {
    setDmState((prev) => {
      const nextThreads = { ...prev.threads };
      delete nextThreads[friendId];
      const nextUnread = { ...prev.unread };
      delete nextUnread[friendId];
      return { threads: nextThreads, unread: nextUnread };
    });
    if (activeDmFriendId === friendId) setActiveDmFriendId(null);
  };
  const [playerAction, setPlayerAction] = useState<CharacterAction>("idle");
  const playerActionRef = useRef<CharacterAction>("idle");
  const actionStartRef = useRef<number>(0);
  const playerEmoteRef = useRef<{ id: EmoteId; startedAt: number; until: number } | null>(null);
  const voteBadgesRef = useRef<Map<string, { kind: VoteBadge; startedAt: number; until: number }>>(new Map());
  const pendingSeatRef = useRef<{ x: number; y: number; facing: Direction8 } | null>(null);
  const pendingDoorRef = useRef(false);
  const seatTilesRef = useRef<Set<string>>(new Set());
  const [doorHover, setDoorHover] = useState(false);
  const doorHoverRef = useRef(false);
  const [doorTip, setDoorTip] = useState<{ x: number; y: number } | null>(null);

  // ------------- single-performer stage & auto-advancing queue line
  interface StageEntry { id: string; name: string; isNpc: boolean; endsAt?: number; trackTitle?: string }
  const stagePerformerRef = useRef<StageEntry | null>(null);
  const stageQueueRef = useRef<StageEntry[]>([]);
  // Player stage lock: "entering" (scripted right-side entry), "performing" (at the DJ booth),
  // "exiting" (scripted left-side exit). While not "none" ALL manual movement is disabled.
  type PlayerStagePhase = "none" | "entering" | "performing" | "exiting";
  const playerStagePhaseRef = useRef<PlayerStagePhase>("none");
  const [playerStagePhase, setPlayerStagePhaseState] = useState<PlayerStagePhase>("none");
  const setPlayerStagePhase = (phase: PlayerStagePhase) => {
    if (playerStagePhaseRef.current === phase) return;
    playerStagePhaseRef.current = phase;
    setPlayerStagePhaseState(phase);
  };
  const stageLockToastAtRef = useRef(0);
  const [stageHud, setStageHud] = useState<{
    performerId: string | null;
    performerName: string | null;
    queueIds: string[];
    playerQueuePos: number;
  }>({ performerId: null, performerName: null, queueIds: [], playerQueuePos: -1 });

  const syncStageHud = useCallback(() => {
    const perf = stagePerformerRef.current;
    const q = stageQueueRef.current;
    setStageHud({
      performerId: perf?.id ?? null,
      performerName: perf?.name ?? null,
      queueIds: q.map((e) => e.id),
      playerQueuePos: q.findIndex((e) => e.id === "player")
    });
  }, []);

  const setAction = useCallback((next: CharacterAction) => {
    playerActionRef.current = next;
    actionStartRef.current = performance.now() / 1000;
    setPlayerAction(next);
  }, []);

  const triggerAction = (a: Exclude<CharacterAction, "idle">) => {
    // Dance / Wave / Hop stand the character up if seated, and cancel any walk-to-seat / walk-to-door
    pendingSeatRef.current = null;
    pendingDoorRef.current = false;
    if (playerActionRef.current === a) {
      setAction("idle");
      return;
    }
    setAction(a);
    if (a === "dance" || a === "wave" || a === "hop") {
      triggerEmote(a);
    }
  };

  const triggerEmote = (id: EmoteId) => {
    const nowSec = performance.now() / 1000;
    playerEmoteRef.current = { id, startedAt: nowSec, until: nowSec + 4.0 };
  };
  const [worldTab, setWorldTab] = useState<"venues" | "rooms">("venues");
  const [helpTab, setHelpTab] = useState<"report" | "news">("news");

  const [chatInput, setChatInput] = useState("");
  const [chatLog, setChatLog] = useState<ChatMessage[]>([
    { id: "sys-0", senderId: "system", senderName: "StudioFeed", text: "Welcome! Walk within 1–2 units of someone to chat. Tap the ground to move.", timestamp: Date.now(), isSystem: true }
  ]);
  const [chatOpen, setChatOpen] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const [live, setLive] = useState<LiveTrack | null>(null);
  const liveRef = useRef<LiveTrack | null>(null);
  liveRef.current = live;
  const [liveProgress, setLiveProgress] = useState(0);
  const [liveStep, setLiveStep] = useState(-1);

  // backpack / build mode
  const [placingItem, setPlacingItem] = useState<string | null>(null);
  const [placingColor, setPlacingColor] = useState<string | undefined>(undefined);
  const [selectedFurn, setSelectedFurn] = useState<string | null>(null);
  const [furnColorOpen, setFurnColorOpen] = useState(false);
  const [movingFurn, setMovingFurn] = useState<string | null>(null);
  const placingRef = useRef(placingItem);
  placingRef.current = placingItem;
  const placingColorRef = useRef(placingColor);
  placingColorRef.current = placingColor;
  // chat rate-limit timestamps (max 3 messages per 4 seconds) & venue-level founder mutes
  const chatTimestampsRef = useRef<number[]>([]);
  const [venueMutedIds, setVenueMutedIds] = useState<Record<string, string[]>>({});
  const venueMutedRef = useRef(venueMutedIds);
  venueMutedRef.current = venueMutedIds;
  const deepLinkHandledRef = useRef(false);
  const selectedRef = useRef(selectedFurn);
  selectedRef.current = selectedFurn;
  const movingRef = useRef(movingFurn);
  movingRef.current = movingFurn;
  const [ghostRot, setGhostRot] = useState(0);
  const ghostRotRef = useRef(0);
  ghostRotRef.current = ghostRot;

  const [doorbells, setDoorbells] = useState<DoorbellReq[]>([]);
  const doorbellsRef = useRef(doorbells);
  doorbellsRef.current = doorbells;

  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const [nearDesk, setNearDesk] = useState(false);
  const [viewport, setViewport] = useState({ w: window.innerWidth, h: window.innerHeight });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const threeRef = useRef<ThreeSceneRenderer | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // ------------- simulation refs (mutated by game loop)
  const player = useRef({ x: 6, y: 8, facing: "S" as Direction8, path: [] as { x: number; y: number }[], moving: false, walkPhase: 0, pendingDesk: false });
  const npcs = useRef<(WorldNpc & { homeX: number; homeY: number; targetX: number; targetY: number; phase: number; bubbleUntil: number; bubbleText: string; bubbles?: Bubble[]; nextChatAt?: number; isInvitedFriend?: boolean; waypoints?: { x: number; y: number }[] })[]>([]);
  const layoutRef = useRef<SceneLayout>(buildVenueLayout(DEFAULT_VENUE_ID));
  const keys = useRef(new Set<string>());
  const joy = useRef({ x: 0, y: 0, active: false, id: -1 });
  const camera = useRef({ x: 6, y: 8 });
  const bubbles = useRef<{ player: Bubble[] }>({ player: [] });
  const hoverTileRef = useRef<{ x: number; y: number } | null>(null);
  const [callFriendsOn, setCallFriendsOn] = useState(false);
  const callFriendsRef = useRef(false);
  callFriendsRef.current = callFriendsOn;
  const pulse = useRef(0);
  const target = useRef<{ x: number; y: number; t: number } | null>(null);
  const pointerDown = useRef<{ x: number; y: number; t: number; id: number } | null>(null);
  const ghost = useRef<{ x: number; y: number } | null>(null);
  /** Ghost tile at the start of the current pointer gesture (before this press moved it). */
  const ghostAtGestureStart = useRef<{ x: number; y: number } | null>(null);
  /** Tile the ghost preview is parked on, mirrored into React state so the Place Here button can enable/disable. */
  const [previewTile, setPreviewTile] = useState<{ x: number; y: number } | null>(null);
  const setGhostTile = (x: number, y: number) => {
    ghost.current = { x, y };
    setPreviewTile((prev) => (prev && prev.x === x && prev.y === y ? prev : { x, y }));
  };
  const crowdTimer = useRef(0);
  const nearDeskRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const pushChat = useCallback((msg: Omit<ChatMessage, "id" | "timestamp">) => {
    setChatLog((prev) => [...prev.slice(-40), { ...msg, id: uid("c"), timestamp: Date.now() }]);
  }, []);

  // persist to per-email account registry
  useEffect(() => {
    persistAccountSave(account.email, save, { needsCharacterSetup: characterSetupOpen, walkthroughCompleted });
  }, [account.email, save, characterSetupOpen, walkthroughCompleted]);

  useEffect(() => {
    setSocialFollows(loadSocialFollows(account.email));
  }, [account.email]);

  useEffect(() => {
    saveVenueOverrides(venueOverrides);
  }, [venueOverrides]);

  useEffect(() => {
    musicEngine.setMuted(save.settings.muted);
  }, [save.settings.muted]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: "end" });
  }, [chatLog, chatOpen]);

  // ------------- scene building
  const findRoomById = useCallback((roomId: string, s: SaveData = saveRef.current): PrivateRoom | null => {
    return s.rooms.find((r) => r.id === roomId) ?? FRIEND_SHOWCASE_ROOMS.find((r) => r.id === roomId) ?? null;
  }, []);

  const currentRoom = location.kind === "private" ? findRoomById(location.roomId, save) : null;
  const canEditCurrentRoom = Boolean(
    currentRoom && (!currentRoom.ownerEmail || currentRoom.ownerEmail.toLowerCase() === account.email.toLowerCase())
  );
  const isInOwnPrivateRoom = location.kind === "private" && canEditCurrentRoom;

  useEffect(() => {
    if (!isInOwnPrivateRoom && modal === "closet") {
      setModal(null);
    }
  }, [isInOwnPrivateRoom, modal]);

  const ownedClothingItems = useMemo(() => {
    const base = ensureOwnedClothingItems(save.ownedClothingItems, save.avatar, save.ownedClothing);
    if (!isFounder) return base;
    const set = new Set(base);
    for (const j of JEWELRY_CATALOG) {
      if (j.id !== "none") set.add(clothingItemKey("jewelry", j.id));
    }
    return Array.from(set);
  }, [save.ownedClothingItems, save.avatar, save.ownedClothing, isFounder]);
  const canEditRoomRef = useRef(canEditCurrentRoom);
  canEditRoomRef.current = canEditCurrentRoom;

  const currentVenue = location.kind === "venue" ? VENUES.find((v) => v.id === location.venueId) ?? VENUES[0] : null;

  const rebuildLayout = useCallback(() => {
    const loc = locationRef.current;
    const s = saveRef.current;
    if (loc.kind === "venue") {
      const vid = resolveVenueId(loc.venueId);
      layoutRef.current = buildVenueLayout(vid, venueOverridesRef.current[vid]);
    } else {
      const room = findRoomById(loc.roomId, s);
      if (!room) {
        layoutRef.current = buildVenueLayout(DEFAULT_VENUE_ID, venueOverridesRef.current[DEFAULT_VENUE_ID]);
      } else {
        layoutRef.current = buildPrivateRoomLayout(room.shape, room.furniture, FLOOR_DECALS);
      }
    }
    // Initialize NPCs cleanly: preserve seated, stage, and queue roles
    const layout = layoutRef.current;
    stagePerformerRef.current = null;
    stageQueueRef.current = [];
    const nowMs = performance.now();
    npcs.current = layout.npcs.map((n, i) => {
      let x = n.x;
      let y = n.y;
      if (n.initialRole === "stage" && layout.stageSpot) {
        x = layout.stageSpot.x;
        y = layout.stageSpot.y;
        stagePerformerRef.current = {
          id: n.id,
          name: n.avatar.displayName,
          isNpc: true,
          endsAt: nowMs + 22000,
          trackTitle: n.avatar.displayName + " Live Set"
        };
      } else if (n.initialRole === "queue" && layout.queueSpots?.[0]) {
        x = layout.queueSpots[0].x;
        y = layout.queueSpots[0].y;
        stageQueueRef.current.push({ id: n.id, name: n.avatar.displayName, isNpc: true });
      } else if (!n.sitting && !layout.walkableTiles.has(tileKey(x, y))) {
        const alt = [...layout.walkableTiles][i] ?? "8,8";
        [x, y] = alt.split(",").map(Number);
      }
      return { ...n, x, y, homeX: n.homeX, homeY: n.homeY, targetX: x, targetY: y, phase: i * 1.7, bubbleUntil: 0, bubbleText: "", bubbles: [], nextChatAt: performance.now() + 2500 + i * 2800 };
    });
    syncStageHud();
  }, []);

  useEffect(() => {
    (window as unknown as { __studiofeed?: unknown }).__studiofeed = {
      state: () => ({
        x: player.current.x,
        y: player.current.y,
        facing: player.current.facing,
        action: playerActionRef.current,
        location: locationRef.current,
        door: layoutRef.current.doorTile,
        seats: listSeats(),
        camera: camera.current,
        stagePerformer: stagePerformerRef.current,
        stageQueue: stageQueueRef.current,
        stagePhase: playerStagePhaseRef.current,
        stageLocked: locationRef.current.kind === "venue" && playerStagePhaseRef.current !== "none",
        path: player.current.path.map((pt) => ({ x: pt.x, y: pt.y })),
        npcs: npcs.current.map((n) => ({ id: n.id, x: n.x, y: n.y, targetX: n.targetX, targetY: n.targetY })),
        stageRestricted: [...stageRestrictedTiles()]
      }),
      travelVenue: (venueId: VenueId) => travel({ kind: "venue", venueId }, false),
      travelRoom: (roomId: string) => travel({ kind: "private", roomId }, false),
      openWorldMap: (tab: "venues" | "rooms" = "venues") => {
        setWorldTab(tab);
        setModal("world");
      },
      toggleCallFriends: (force?: boolean) => toggleCallFriends(force),
      openPhoneTab: (app: "friends" | "catalogue" | "clothes" | "socials" | "feed" | "messenger") => {
        setPhoneApp(app as typeof phoneApp);
        setModal("phone");
      },
      triggerVenueChatter: () => {
        const now = performance.now();
        const lines = ["This venue goes crazy!", "Love these chunky lounge props!", "Dropping a +1 Like on this beat!", "Check out the retro arcade!"];
        npcs.current.slice(0, 4).forEach((n, idx) => {
          const line = lines[idx % lines.length];
          n.bubbleText = line;
          n.bubbleUntil = now + 8000;
          n.bubbles = [{ id: uid("vb"), text: line, createdAt: now - idx * 400, until: now + 8000 }];
        });
        return true;
      },
      placeLoungeShowcase: () => {
        const loc = locationRef.current;
        if (loc.kind !== "private") return false;
        const showcase = [
          ...createStarterRoomFurniture(),
          { instanceId: "demo-sofa", itemId: "couch-plush-modular", x: 1, y: 5, rotation: 0 as const },
          { instanceId: "demo-table", itemId: "coffeetable-mid", x: 4, y: 5, rotation: 0 as const },
          { instanceId: "demo-lava", itemId: "lamp-lava", x: 4, y: 5, rotation: 0 as const },
          { instanceId: "demo-arcade", itemId: "arcade-retro", x: 8, y: 3, rotation: 0 as const },
          { instanceId: "demo-vinyl", itemId: "vinyl-shelf", x: 1, y: 2, rotation: 0 as const },
          { instanceId: "demo-cooler", itemId: "cooler-custom", x: 7, y: 6, rotation: 0 as const },
          { instanceId: "demo-neon", itemId: "neon-music-art", x: 6, y: 0, rotation: 0 as const },
          { instanceId: "demo-tile-1", itemId: "dance-tile-led", x: 5, y: 7, rotation: 0 as const },
          { instanceId: "demo-tile-2", itemId: "dance-tile-led", x: 6, y: 7, rotation: 0 as const }
        ];
        updateRoom(loc.roomId, (r) => ({ ...r, furniture: showcase }));
        return true;
      },
      openFirstNpcProfile: () => {
        const npc = npcs.current[0];
        if (!npc) return false;
        const where = currentVenue?.name ?? currentRoom?.name ?? "StudioFeed";
        const isFr = saveRef.current.friends.some((f) => f.name.toLowerCase() === npc.avatar.displayName.toLowerCase());
        setProfileModal(buildNpcProfile(npc, where, isFr));
        return true;
      },
      selectFirstMovableVenueProp: () => {
        if (!isFounder || locationRef.current.kind !== "venue") return false;
        const prop = layoutRef.current.props.find((p) => MOVABLE_VENUE_PROP_KINDS.has(p.kind));
        if (!prop) return false;
        setSelectedVenuePropId(prop.id);
        return true;
      },
      selectFirstRoomFurniture: () => {
        if (!canEditRoomRef.current || locationRef.current.kind !== "private") return false;
        const furn = currentRoomFurniture();
        if (!furn.length) return false;
        setSelectedFurn(furn[0].instanceId);
        return true;
      },
      finishCharacterSetup: () => setCharacterSetupOpen(false),
      closeModal: () => {
        setModal(null);
        setProfileModal(null);
      },
      project: (gx: number, gy: number) => {
        const canvas = canvasRef.current!;
        const rect = canvas.getBoundingClientRect();
        const zoom = zoomFor(rect.width, rect.height);
        const cam = gridToWorld(camera.current.x, camera.current.y);
        const w = gridToWorld(gx, gy);
        return { x: rect.left + rect.width / 2 + (w.x - cam.x) * zoom, y: rect.top + rect.height / 2 + 12 + (w.y - cam.y) * zoom };
      },
      doorPoint: () => {
        const d = getDoorGeometry(layoutRef.current);
        const canvas = canvasRef.current!;
        const rect = canvas.getBoundingClientRect();
        const zoom = zoomFor(rect.width, rect.height);
        const cam = gridToWorld(camera.current.x, camera.current.y);
        return { x: rect.left + rect.width / 2 + (d.cx - cam.x) * zoom, y: rect.top + rect.height / 2 + 12 + (d.cy - 40 - cam.y) * zoom };
      }
    };
  });

  // ------------- travel
  const travel = useCallback(
    (loc: Location, announce = true) => {
      locationRef.current = loc;
      setLocation(loc);
      rebuildLayout();
      const spawn = layoutRef.current.spawn;
      let sx = spawn.x;
      let sy = spawn.y;
      if (!layoutRef.current.walkableTiles.has(tileKey(sx, sy))) {
        const first = [...layoutRef.current.walkableTiles][0];
        if (first) [sx, sy] = first.split(",").map(Number);
      }
      player.current.x = sx;
      player.current.y = sy;
      player.current.path = [];
      player.current.pendingDesk = false;
      pendingSeatRef.current = null;
      pendingDoorRef.current = false;
      setPlayerStagePhase("none");
      playerActionRef.current = "idle";
      setPlayerAction("idle");
      camera.current = { x: sx, y: sy };
      bubbles.current.player = [];
      setCallFriendsOn(false);
      setPlacingItem(null);
      setSelectedFurn(null);
      setMovingFurn(null);
      setSelectedVenuePropId(null);
      setMovingVenuePropId(null);
      setModal(null);
      if (announce) {
        const name = loc.kind === "venue" ? VENUES.find((v) => v.id === loc.venueId)?.name : findRoomById(loc.roomId, saveRef.current)?.name;
        pushChat({ senderId: "system", senderName: "StudioFeed", text: "Arrived at " + name + ".", isSystem: true });
      }
    },
    [pushChat, rebuildLayout]
  );

  // initial layout
  useEffect(() => {
    rebuildLayout();
    const spawn = layoutRef.current.spawn;
    let sx = spawn.x;
    let sy = spawn.y;
    if (!layoutRef.current.walkableTiles.has(tileKey(sx, sy))) {
      const first = [...layoutRef.current.walkableTiles][0];
      if (first) [sx, sy] = first.split(",").map(Number);
    }
    player.current.x = sx;
    player.current.y = sy;
    camera.current = { x: sx, y: sy };
  }, [rebuildLayout]);

  // rebuild layout when furniture / rooms change
  useEffect(() => {
    if (location.kind === "private") {
      const room = save.rooms.find((r) => r.id === location.roomId);
      if (!room) {
        // The private room is gone: fall back to the user's own Private Room, never a public venue.
        const home = defaultStartLocation(saveRef.current, account.email);
        if (home.kind === "private" && home.roomId !== location.roomId) travel(home, false);
        else if (home.kind === "venue") travel(home, false);
        return;
      }
      layoutRef.current = buildPrivateRoomLayout(room.shape, room.furniture, FLOOR_DECALS);
    }
  }, [save.rooms, location, travel]);

  // ------------- audio unlock on first gesture
  useEffect(() => {
    const unlock = () => musicEngine.unlock();
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("touchend", unlock, { passive: true });
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("touchend", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // ------------- keyboard
  useEffect(() => {
    const typing = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT");
    };
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return;
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        keys.current.add(k);
        e.preventDefault();
      }
      if (k === "escape") {
        setModal(null);
        setPlacingItem(null);
        setMovingFurn(null);
      }
      if (k === "r" && (placingRef.current || movingRef.current)) setGhostRot((r) => (r + 1) % 4);
      if (k === "e") {
        const desk = layoutRef.current.deskPcTile;
        if (desk && gridDistance(player.current.x, player.current.y, desk.x, desk.y) <= 2.2) setModal("studio");
      }
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    const blur = () => keys.current.clear();
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  // ------------- resize
  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, []);

  // ------------- collision helpers
  /** True while the player is the stage performer or walking the scripted stage entry / exit. */
  const isPlayerStageLocked = () => locationRef.current.kind === "venue" && playerStagePhaseRef.current !== "none";

  /**
   * Stage tiles the player may never walk onto manually: the whole stage deck (incl. the back-right
   * entry stairs) plus the back-left exit stairs. Performers only cross these on the scripted
   * right-entry / left-exit routes.
   */
  const stageRestrictedTiles = (): Set<string> => {
    const out = new Set<string>();
    const layout = layoutRef.current;
    if (locationRef.current.kind !== "venue" || !layout.stageSpot) return out;
    for (const t of layout.tiles) if (t.kind === "stage") out.add(tileKey(t.x, t.y));
    if (layout.stageExitSpot) out.add(tileKey(layout.stageExitSpot.x, layout.stageExitSpot.y));
    if (layout.stageEntrySpot) out.add(tileKey(layout.stageEntrySpot.x, layout.stageEntrySpot.y));
    return out;
  };

  /** Walkable tiles for manual player movement (stage deck + stage stairs removed). */
  const manualWalkableTiles = (): Set<string> => {
    const walk = new Set(layoutRef.current.walkableTiles);
    for (const k of stageRestrictedTiles()) walk.delete(k);
    return walk;
  };

  const isWalkable = (x: number, y: number) => manualWalkableTiles().has(tileKey(Math.round(x), Math.round(y)));

  const nearestWalkable = (gx: number, gy: number): { x: number; y: number } | null => {
    const rx = Math.round(gx);
    const ry = Math.round(gy);
    const walk = manualWalkableTiles();
    if (walk.has(tileKey(rx, ry))) return { x: rx, y: ry };
    let best: { x: number; y: number } | null = null;
    let bestD = Infinity;
    for (const k of walk) {
      const [x, y] = k.split(",").map(Number);
      const d = Math.hypot(x - gx, y - gy);
      if (d < bestD) {
        bestD = d;
        best = { x, y };
      }
    }
    return bestD < 3 ? best : null;
  };

  const walkTo = (gx: number, gy: number, pendingDesk = false) => {
    const goal = nearestWalkable(gx, gy);
    if (!goal) return false;
    if (isPlayerStageLocked()) return false;
    const start = { x: player.current.x, y: player.current.y };
    const path = findPath8(start, goal, manualWalkableTiles());
    if (path.length === 0 && (Math.round(start.x) !== goal.x || Math.round(start.y) !== goal.y)) return false;
    player.current.path = path;
    player.current.pendingDesk = pendingDesk;
    target.current = { x: goal.x, y: goal.y, t: performance.now() / 1000 };
    return true;
  };

  // ------------- seating & exit door helpers
  const seatFacingFromRotation = (rot: number): Direction8 => (["S", "W", "N", "E"] as Direction8[])[((rot % 4) + 4) % 4];

  interface SeatHit { x: number; y: number; facing: Direction8; seatGroupId?: string }

  const listSeats = (): SeatHit[] => {
    const loc = locationRef.current;
    if (loc.kind === "venue") {
      return layoutRef.current.props
        .filter((pr) => pr.sittable)
        .map((pr) => ({ x: pr.x, y: pr.y, facing: pr.facing ?? "SE", seatGroupId: pr.seatGroupId }));
    }
    const seats: SeatHit[] = [];
    for (const f of currentRoomFurniture()) {
      const item = FURN_BY_ID.get(f.itemId);
      if (!item?.isSittable) continue;
      const facing = seatFacingFromRotation(f.rotation);
      const cap = item.seatCapacity ?? (item.category === "couch" ? 2 : 1);
      if (cap <= 1) {
        // Chairs & stools: strictly 1 person
        seats.push({ x: f.x, y: f.y, facing });
      } else {
        // Sofas & booths: multiple distinct clickable seat slots centered over the 2x1 footprint
        const cOff = getFurnitureCenterOffset(f.itemId, f.rotation);
        const offsets = cap === 2 ? [-0.38, 0.38] : [-0.55, 0, 0.55];
        const alongY = facing === "E" || facing === "W";
        for (const off of offsets) {
          seats.push({
            x: f.x + cOff.dx + (alongY ? 0 : off),
            y: f.y + cOff.dy + (alongY ? off : 0),
            facing,
            seatGroupId: f.instanceId
          });
        }
      }
    }
    return seats;
  };

  /** Generous seat hit-test in world pixels, including backrest pixels above the tile diamond. */
  const hitSeatAt = (wx: number, wy: number): SeatHit | null => {
    let best: SeatHit | null = null;
    let bestScore = Infinity;
    for (const seat of listSeats()) {
      const c = gridToWorld(seat.x, seat.y);
      const dx = wx - c.x;
      const dy = wy - c.y;
      const inDiamond = Math.abs(dx) / (TILE_W / 2 + 6) + Math.abs(dy) / (TILE_H / 2 + 4) <= 1.12;
      // backrest / seat body above the tile — kept narrow so neighbouring floor tile centres never count as the seat
      const inBody = Math.abs(dx) <= 23 && dy <= 6 && dy >= -46;
      if (inDiamond || inBody) {
        const score = Math.hypot(dx, (dy + 12) * 1.4);
        if (score < bestScore) {
          bestScore = score;
          best = seat;
        }
      }
    }
    return best;
  };

  const screenToWorld = (sx: number, sy: number) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const zoom = zoomFor(rect.width, rect.height);
    const cam = gridToWorld(camera.current.x, camera.current.y);
    return {
      x: (sx - rect.left - rect.width / 2) / zoom + cam.x,
      y: (sy - rect.top - (rect.height / 2 + 12)) / zoom + cam.y
    };
  };

  // 2D fallback: which furniture sprite's opaque pixels are under this world-space point?
  const spriteAlphaCache = new Map<string, { w: number; h: number; data: Uint8ClampedArray }>();
  const spritePixelHit2D = (
    wx: number,
    wy: number,
    furn: { instanceId: string; itemId: string; x: number; y: number; rotation: number; customColor?: string }[]
  ) => {
    const pxPerUnit = 32 * Math.SQRT2;
    const ordered = [...furn].sort((a, b) => b.x + b.y - (a.x + a.y));
    for (const f of ordered) {
      if (!isSpriteFurniture(f.itemId)) continue;
      const entry = getFurnitureSprite(f.itemId, f.rotation);
      if (!entry) continue;
      const img = getSpriteImageSource(entry.spriteKey, f.customColor);
      const size = getLoadedSpriteSize(entry.spriteKey);
      if (!img || !size) continue;
      const c = gridToWorld(f.x, f.y);
      const h = entry.heightWorld * pxPerUnit;
      const w = h * (size.width / size.height) * entry.widthScale;
      const bottom = c.y + entry.anchorBelow * pxPerUnit + entry.yOffset * pxPerUnit;
      let lx = wx - (c.x - w / 2);
      const ly = wy - (bottom - h);
      if (lx < 0 || ly < 0 || lx > w || ly > h) continue;
      if (entry.flipX) lx = w - lx;
      const key = entry.spriteKey + ":" + (f.customColor ?? "");
      let cached = spriteAlphaCache.get(key);
      if (!cached) {
        try {
          const cv = document.createElement("canvas");
          cv.width = size.width;
          cv.height = size.height;
          const cx = cv.getContext("2d", { willReadFrequently: true });
          if (!cx) continue;
          cx.drawImage(img, 0, 0, size.width, size.height);
          cached = { w: size.width, h: size.height, data: cx.getImageData(0, 0, size.width, size.height).data };
          spriteAlphaCache.set(key, cached);
        } catch {
          continue;
        }
      }
      const px = Math.min(cached.w - 1, Math.max(0, Math.floor((lx / w) * cached.w)));
      const py = Math.min(cached.h - 1, Math.max(0, Math.floor((ly / h) * cached.h)));
      if (cached.data[(py * cached.w + px) * 4 + 3] >= 90) return f;
    }
    return undefined;
  };

  const hitDoorAt = (wx: number, wy: number) => {
    const d = getDoorGeometry(layoutRef.current);
    return wx >= d.x0 && wx <= d.x1 && wy >= d.y0 && wy <= d.y1;
  };

  // 2D fallback: is this world-space point on one of the room's back wall faces?
  // Mirrors IsoRenderer: NW face where there is no (x-1, y) neighbour, NE face where there is no (x, y-1) neighbour,
  // each face rising WALL_H_2D (104) px above its floor edge.
  const WALL_H_2D = 104;
  const hitWall2DAt = (wx: number, wy: number) => {
    const layout = layoutRef.current;
    if (layout.outdoor) return false;
    const tileSet = new Set(layout.tiles.map((t) => t.x + "," + t.y));
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;
    for (const t of layout.tiles) {
      const c = gridToWorld(t.x, t.y);
      if (!tileSet.has(t.x - 1 + "," + t.y)) {
        const x0 = c.x - hw;
        if (wx >= x0 - 1 && wx <= c.x + 1) {
          const base = c.y - ((wx - x0) / hw) * hh; // edge rises from (x0, c.y) to (c.x, c.y - hh)
          if (wy <= base + 1 && wy >= base - WALL_H_2D - 8) return true;
        }
      }
      if (!tileSet.has(t.x + "," + (t.y - 1))) {
        const x1 = c.x + hw;
        if (wx >= c.x - 1 && wx <= x1 + 1) {
          const base = c.y - hh + ((wx - c.x) / hw) * hh; // edge falls from (c.x, c.y - hh) to (x1, c.y)
          if (wy <= base + 1 && wy >= base - WALL_H_2D - 8) return true;
        }
      }
    }
    return false;
  };

  /** True when the pointer is over an editable wall of a private room the player owns (and not placing/moving furniture). */
  const isEditableWallHit = (clientX: number, clientY: number) => {
    if (locationRef.current.kind !== "private" || !canEditRoomRef.current) return false;
    if (placingRef.current || movingRef.current) return false;
    const three = threeRef.current;
    if (three) return Boolean(three.pickAt(clientX, clientY).wall);
    const wpt = screenToWorld(clientX, clientY);
    if (hitDoorAt(wpt.x, wpt.y)) return false;
    return hitWall2DAt(wpt.x, wpt.y);
  };

  const openWallsFloorsCatalogue = () => {
    setPaintPanelOpen(false);
    setCatalogueStart("walls");
    setCatalogueNonce((n) => n + 1);
    setPhoneApp("chair");
    setModal("phone");
  };

  const refreshSeatTiles = () => {
    seatTilesRef.current = new Set(listSeats().map((st) => tileKey(st.x, st.y)));
  };

  /** Walk onto a seat tile (seat tiles are allowed as the path goal) and sit on arrival. */
  const goSit = (rawSeat: SeatHit) => {
    // If an NPC is sitting on this exact slot, automatically pick an open slot on the same multi-seat sofa/booth!
    const isOccupiedByNpc = (sx: number, sy: number) =>
      npcs.current.some((n) => n.sitting && Math.round(n.x) === sx && Math.round(n.y) === sy);
    let seat = rawSeat;
    if (isOccupiedByNpc(seat.x, seat.y)) {
      const sibling = seat.seatGroupId
        ? listSeats().find((s) => s.seatGroupId === seat.seatGroupId && !isOccupiedByNpc(s.x, s.y))
        : undefined;
      if (!sibling) {
        showToast("That seat is taken.");
        return;
      }
      seat = sibling;
    }
    if (isPlayerStageLocked()) {
      notifyStageLocked();
      return;
    }
    const p = player.current;
    pendingDoorRef.current = false;
    if (Math.hypot(p.x - seat.x, p.y - seat.y) < 0.15) {
      p.path = [];
      p.facing = seat.facing;
      pendingSeatRef.current = null;
      setAction("sit");
      return;
    }
    if (playerActionRef.current === "sit") setAction("idle");
    const walk = manualWalkableTiles();
    walk.add(tileKey(seat.x, seat.y));
    // starting from another seat: allow leaving it
    walk.add(tileKey(Math.round(p.x), Math.round(p.y)));
    const path = findPath8({ x: p.x, y: p.y }, { x: seat.x, y: seat.y }, walk);
    if (path.length === 0) {
      showToast("Can't reach that seat from here.");
      return;
    }
    p.path = path;
    p.pendingDesk = false;
    pendingSeatRef.current = { x: seat.x, y: seat.y, facing: seat.facing };
    target.current = { x: seat.x, y: seat.y, t: performance.now() / 1000 };
  };

  const standUp = () => {
    if (playerActionRef.current === "sit") setAction("idle");
    pendingSeatRef.current = null;
  };

  const openExitPicker = () => {
    setWorldTab(locationRef.current.kind === "private" ? "rooms" : "venues");
    setModal("world");
  };

  const goToDoor = () => {
    if (isPlayerStageLocked()) {
      notifyStageLocked();
      return;
    }
    const p = player.current;
    const door = layoutRef.current.doorTile ?? { x: 0, y: 3 };
    standUp();
    pendingDoorRef.current = false;
    if (gridDistance(p.x, p.y, door.x, door.y) <= 1.6) {
      p.path = [];
      openExitPicker();
      return;
    }
    const doorWalk = manualWalkableTiles();
    let goal: { x: number; y: number } | null = doorWalk.has(tileKey(door.x, door.y)) ? door : null;
    if (!goal) {
      goal = [[door.x + 1, door.y], [door.x, door.y + 1], [door.x + 1, door.y + 1]]
        .filter(([x, y]) => doorWalk.has(tileKey(x, y)))
        .map(([x, y]) => ({ x, y }))[0] ?? null;
    }
    if (!goal) return;
    const walk = doorWalk;
    walk.add(tileKey(Math.round(p.x), Math.round(p.y)));
    const path = findPath8({ x: p.x, y: p.y }, goal, walk);
    if (path.length === 0 && (Math.round(p.x) !== goal.x || Math.round(p.y) !== goal.y)) {
      openExitPicker();
      return;
    }
    p.path = path;
    p.pendingDesk = false;
    target.current = { x: goal.x, y: goal.y, t: performance.now() / 1000 };
    if (path.length === 0) {
      openExitPicker();
      return;
    }
    pendingDoorRef.current = true;
    showToast("Walking to the exit…");
  };

  // ------------- screen <-> grid
  const isRooftopVenueId = (loc: { kind: string; venueId?: string }) =>
    loc.kind === "venue" && (loc.venueId === "tokyo-shibuya-sky" || loc.venueId === "nyc-boroughs" || loc.venueId === "mexico-city-roma-plaza");

  const zoomFor = (w: number, h: number) => {
    const isVenue = locationRef.current.kind === "venue";
    const isMobile = w < 640;
    if (isMobile) {
      const mobileBase = Math.min(w / (isVenue ? 460 : 410), h / (isVenue ? 680 : 620));
      return Math.max(isVenue ? 0.86 : 0.96, Math.min(1.18, mobileBase * 0.96 + 0.08));
    }
    const base = Math.min(w / (isVenue ? 960 : 820), h / (isVenue ? 620 : 540));
    const z = Math.max(0.88, Math.min(isVenue ? 1.34 : 1.46, base * 1.04 + 0.14));
    // Rooftop venues pull back so the back glass railing, skyscraper facade and skyline read clearly;
    // all other public venues pull back slightly so their chibi city landmarks, signage and transit frame the stage!
    if (isRooftopVenueId(locationRef.current)) return z * (isMobile ? 0.72 : 0.52);
    if (locationRef.current.kind === "venue" && locationRef.current.venueId === "the-hub") return z * (isMobile ? 0.74 : 0.54);
    if (isVenue) return z * (isMobile ? 0.80 : 0.64);
    return z;
  };

  const screenToGrid = (sx: number, sy: number) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const zoom = zoomFor(rect.width, rect.height);
    const cam = gridToWorld(camera.current.x, camera.current.y);
    const wx = (sx - rect.left - rect.width / 2) / zoom + cam.x;
    const wy = (sy - rect.top - (rect.height / 2 + 12)) / zoom + cam.y;
    return worldToGrid(wx, wy);
  };

  const currentRoomFurniture = (): { instanceId: string; itemId: string; x: number; y: number; rotation: number }[] => {
    const loc = locationRef.current;
    if (loc.kind !== "private") return [];
    return findRoomById(loc.roomId, saveRef.current)?.furniture ?? [];
  };

  const tileExists = (x: number, y: number) => layoutRef.current.tiles.some((t) => t.x === x && t.y === y);

  const canPlaceAt = (itemId: string, x: number, y: number, ignoreInstance?: string | null, rotation = 0) => {
    const targetTiles = getFurnitureFootprintTiles(itemId, x, y, rotation);
    const item = FURN_BY_ID.get(itemId);
    const furn = currentRoomFurniture();
    for (const t of targetTiles) {
      if (!tileExists(t.x, t.y)) return false;
    }
    if (item?.isFloorDecal) {
      return !furn.some(
        (f) => f.x === x && f.y === y && FURN_BY_ID.get(f.itemId)?.isFloorDecal && f.instanceId !== ignoreInstance
      );
    }
    // Collect tiles currently occupied by ignored instance (when moving/rotating it)
    const ignoredKeys = new Set<string>();
    if (ignoreInstance) {
      const ig = furn.find((f) => f.instanceId === ignoreInstance);
      if (ig) {
        for (const t of getFurnitureFootprintTiles(ig.itemId, ig.x, ig.y, ig.rotation)) {
          ignoredKeys.add(tileKey(t.x, t.y));
        }
      }
    }
    // Table Small-Prop Stacking: small tabletop props (lava lamps, plants, mini speakers) can sit directly on top of coffee/side tables!
    if (isTabletopPropItem(itemId)) {
      const tableUnder = furn.find(
        (f) =>
          f.instanceId !== ignoreInstance &&
          isTableSurfaceItem(f.itemId) &&
          getFurnitureFootprintTiles(f.itemId, f.x, f.y, f.rotation).some((ft) => ft.x === x && ft.y === y)
      );
      if (tableUnder) {
        const anotherTopProp = furn.some(
          (f) => f.instanceId !== ignoreInstance && f.x === x && f.y === y && isTabletopPropItem(f.itemId)
        );
        return !anotherTopProp;
      }
    }

    // Collect all tiles occupied by other solid furniture
    const occupiedKeys = new Set<string>();
    for (const f of furn) {
      if (f.instanceId === ignoreInstance || FURN_BY_ID.get(f.itemId)?.isFloorDecal) continue;
      for (const ft of getFurnitureFootprintTiles(f.itemId, f.x, f.y, f.rotation)) {
        occupiedKeys.add(tileKey(ft.x, ft.y));
      }
    }
    const px = Math.round(player.current.x);
    const py = Math.round(player.current.y);
    for (const t of targetTiles) {
      const k = tileKey(t.x, t.y);
      if (occupiedKeys.has(k)) return false;
      if (!layoutRef.current.walkableTiles.has(k) && !ignoredKeys.has(k)) return false;
      if (px === t.x && py === t.y) return false;
    }
    return true;
  };

  const updateRoom = (roomId: string, fn: (r: PrivateRoom) => PrivateRoom) => {
    setSave((s) => ({ ...s, rooms: s.rooms.map((r) => (r.id === roomId ? fn(r) : r)) }));
  };

  const placeFromBackpack = (itemId: string, x: number, y: number, rotation: number) => {
    const loc = locationRef.current;
    if (loc.kind !== "private") return;
    if (!canPlaceAt(itemId, x, y, null, rotation)) {
      showToast("Can't place there — pick an empty floor tile.");
      return;
    }
    if ((saveRef.current.backpack[itemId] ?? 0) <= 0) {
      setPlacingItem(null);
      return;
    }
    const chosenColor = sanitizeHexColor(placingColorRef.current ?? saveRef.current.backpackColors?.[itemId]);
    updateRoom(loc.roomId, (r) => ({
      ...r,
      furniture: [...r.furniture, { instanceId: uid("f"), itemId, x, y, rotation: (rotation % 4) as 0 | 1 | 2 | 3, ...(chosenColor ? { customColor: chosenColor } : {}) }]
    }));
    setSave((s) => {
      const bp = { ...s.backpack };
      bp[itemId] = Math.max(0, (bp[itemId] ?? 0) - 1);
      if (bp[itemId] === 0) delete bp[itemId];
      return { ...s, backpack: bp };
    });
    showToast("Placed " + (FURN_BY_ID.get(itemId)?.name ?? "furniture"));
    ghost.current = null;
    setPreviewTile(null);
  };

  /** Commit the ghost preview (Place Here, or a confirming tap on the previewed tile). */
  const confirmPlacement = () => {
    const g = ghost.current;
    if (!g || !canEditRoomRef.current) return;
    if (placingRef.current) {
      if (!canPlaceAt(placingRef.current, g.x, g.y, null, ghostRotRef.current)) {
        showToast("Can't place there — pick an empty floor tile.");
        return;
      }
      placeFromBackpack(placingRef.current, g.x, g.y, ghostRotRef.current);
      setPlacingItem(null);
      return;
    }
    if (movingRef.current) moveFurnitureTo(movingRef.current, g.x, g.y, ghostRotRef.current);
  };

  const cancelPlacement = () => {
    setPlacingItem(null);
    setMovingFurn(null);
    ghost.current = null;
    setPreviewTile(null);
  };

  const moveFurnitureTo = (instanceId: string, x: number, y: number, rotation = 0) => {
    const loc = locationRef.current;
    if (loc.kind !== "private") return;
    const f = currentRoomFurniture().find((ff) => ff.instanceId === instanceId);
    if (!f) return;
    if (!canPlaceAt(f.itemId, x, y, instanceId, rotation)) {
      showToast("Can't move there.");
      return;
    }
    const oldTableTiles = isTableSurfaceItem(f.itemId)
      ? new Set(getFurnitureFootprintTiles(f.itemId, f.x, f.y, f.rotation).map((t) => tileKey(t.x, t.y)))
      : null;
    const dx = x - f.x;
    const dy = y - f.y;
    updateRoom(loc.roomId, (r) => ({
      ...r,
      furniture: r.furniture.map((ff) => {
        if (ff.instanceId === instanceId) {
          return { ...ff, x, y, rotation: (rotation % 4) as 0 | 1 | 2 | 3 };
        }
        if (oldTableTiles && isTabletopPropItem(ff.itemId) && oldTableTiles.has(tileKey(ff.x, ff.y))) {
          return { ...ff, x: ff.x + dx, y: ff.y + dy };
        }
        return ff;
      })
    }));
    setMovingFurn(null);
    setSelectedFurn(null);
    ghost.current = null;
    setPreviewTile(null);
  };

  // ------------- single-performer stage & auto-advancing queue helpers
  type GridPt = { x: number; y: number };

  const notifyStageLocked = () => {
    const now = performance.now();
    if (now - stageLockToastAtRef.current < 2500) return;
    stageLockToastAtRef.current = now;
    showToast("Movement is locked on stage — use “Leave Stage” to exit by the left stairs.");
  };

  /** Append waypoints, skipping duplicates / the tile the path already ends on. */
  const appendWaypoints = (path: GridPt[], pts: GridPt[], from: GridPt) => {
    for (const pt of pts) {
      const last = path.length > 0 ? path[path.length - 1] : from;
      if (Math.round(last.x) === pt.x && Math.round(last.y) === pt.y) continue;
      path.push({ x: pt.x, y: pt.y });
    }
  };

  /** Back-right stage entry stairs tile (just left of the right-side queue line). */
  const stageRightStairs = (): GridPt => {
    const entry = layoutRef.current.stageEntrySpot;
    if (entry) return { x: entry.x, y: entry.y };
    const q = layoutRef.current.queueSpots?.[0];
    return q ? { x: q.x - 1, y: q.y } : { x: 31, y: 1 };
  };

  /** Walk the player to a floor spot (e.g. a queue spot) without ever crossing the stage. */
  const walkPlayerToSpot = (gx: number, gy: number, facing: Direction8) => {
    const p = player.current;
    const walk = manualWalkableTiles();
    walk.add(tileKey(gx, gy));
    walk.add(tileKey(Math.round(p.x), Math.round(p.y)));
    const path = findPath8({ x: p.x, y: p.y }, { x: gx, y: gy }, walk);
    p.path = path;
    p.pendingDesk = false;
    pendingSeatRef.current = null;
    pendingDoorRef.current = false;
    if (path.length === 0) {
      p.facing = facing;
    }
    target.current = { x: gx, y: gy, t: performance.now() / 1000 };
  };

  const positionQueueMembers = () => {
    const spots = layoutRef.current.queueSpots ?? [];
    stageQueueRef.current.forEach((entry, idx) => {
      const sp = spots[idx];
      if (!sp) return;
      if (entry.id === "player") {
        walkPlayerToSpot(sp.x, sp.y, sp.facing);
      } else {
        const npc = npcs.current.find((n) => n.id === entry.id);
        if (npc) {
          npc.waypoints = undefined;
          npc.targetX = sp.x;
          npc.targetY = sp.y;
          npc.facing = sp.facing;
        }
      }
    });
  };

  /**
   * Scripted stage ENTRY, strictly from the right:
   * floor -> right-side queue line (#1 spot) -> up the back-right entry stairs -> across the
   * backstage corridor to the centre DJ booth (facing the crowd).
   */
  const beginPlayerStageEntry = () => {
    const layout = layoutRef.current;
    const spot = layout.stageSpot;
    const p = player.current;
    if (!spot) return;
    const stairs = stageRightStairs();
    const approach = layout.queueSpots?.[0] ?? { x: stairs.x + 1, y: stairs.y };
    const restricted = stageRestrictedTiles();
    const here = tileKey(Math.round(p.x), Math.round(p.y));
    const path: GridPt[] = [];
    if (restricted.has(here)) {
      // Already on the stage deck / stairs (should not happen): walk straight to the booth.
      appendWaypoints(path, [{ x: spot.x, y: spot.y }], p);
    } else {
      const floor = manualWalkableTiles();
      floor.add(here);
      const toQueue = findPath8({ x: p.x, y: p.y }, { x: approach.x, y: approach.y }, floor);
      appendWaypoints(path, toQueue, p);
      const corridor: GridPt[] = [{ x: stairs.x, y: stairs.y }];
      if (stairs.y === spot.y) {
        const step = spot.x >= stairs.x ? 1 : -1;
        for (let x = stairs.x + step; step > 0 ? x <= spot.x : x >= spot.x; x += step) corridor.push({ x, y: stairs.y });
      } else {
        const stepY = spot.y >= stairs.y ? 1 : -1;
        for (let y = stairs.y + stepY; stepY > 0 ? y <= spot.y : y >= spot.y; y += stepY) corridor.push({ x: stairs.x, y });
        if (spot.x !== stairs.x) corridor.push({ x: spot.x, y: spot.y });
      }
      appendWaypoints(path, corridor, p);
    }
    p.pendingDesk = false;
    pendingSeatRef.current = null;
    pendingDoorRef.current = false;
    p.path = path;
    setPlayerStagePhase("entering");
    if (path.length === 0) {
      p.facing = spot.facing;
      setPlayerStagePhase("performing");
    }
    target.current = null;
  };

  /**
   * Scripted stage EXIT, strictly to the left:
   * current stage position -> backstage corridor -> back-left exit stairs -> down onto the venue
   * floor left of the stage. Manual movement stays locked until the exit is complete.
   */
  const beginPlayerStageExit = () => {
    const layout = layoutRef.current;
    const exit = layout.stageExitSpot;
    const p = player.current;
    if (!exit || locationRef.current.kind !== "venue") {
      setPlayerStagePhase("none");
      return;
    }
    const floor = layout.stageExitFloorSpot ?? { x: exit.x, y: exit.y + 1 };
    const here = tileKey(Math.round(p.x), Math.round(p.y));
    if (!stageRestrictedTiles().has(here)) {
      // Never made it onto the stage (still walking to the right-side stairs): nothing to exit.
      p.path = [];
      setPlayerStagePhase("none");
      return;
    }
    const path: GridPt[] = [];
    const rx = Math.round(p.x);
    const ry = Math.round(p.y);
    const corridor: GridPt[] = [];
    if (exit.y === ry) {
      const step = exit.x >= rx ? 1 : -1;
      for (let x = rx; step > 0 ? x <= exit.x : x >= exit.x; x += step) corridor.push({ x, y: exit.y });
    } else if (exit.x === rx) {
      const stepY = exit.y >= ry ? 1 : -1;
      for (let y = ry; stepY > 0 ? y <= exit.y : y >= exit.y; y += stepY) corridor.push({ x: exit.x, y });
    } else {
      corridor.push({ x: exit.x, y: exit.y });
    }
    appendWaypoints(path, corridor, p);
    appendWaypoints(path, [{ x: floor.x, y: floor.y }], p);
    p.pendingDesk = false;
    pendingSeatRef.current = null;
    pendingDoorRef.current = false;
    p.path = path;
    setPlayerStagePhase("exiting");
    target.current = null;
  };

  /** Send an NPC performer onto the stage strictly from the right: queue -> back-right stairs -> DJ booth. */
  const routeNpcOntoStageFromRight = (npc: (typeof npcs.current)[number]) => {
    const layout = layoutRef.current;
    const spot = layout.stageSpot;
    if (!spot) return;
    const stairs = stageRightStairs();
    const approach = layout.queueSpots?.[0] ?? { x: stairs.x + 1, y: stairs.y };
    const wps: GridPt[] = [];
    const onStage = stageRestrictedTiles().has(tileKey(Math.round(npc.x), Math.round(npc.y)));
    if (!onStage && Math.hypot(npc.x - stairs.x, npc.y - stairs.y) > 0.1) {
      wps.push({ x: approach.x, y: approach.y });
    }
    if (!onStage) wps.push({ x: stairs.x, y: stairs.y });
    wps.push({ x: spot.x, y: spot.y });
    npc.waypoints = wps;
    npc.targetX = wps[0].x;
    npc.targetY = wps[0].y;
    npc.facing = spot.facing;
  };

  /** Send an NPC performer off the stage strictly via the back-left exit stairs, then home. */
  const routeNpcOffStageViaExit = (npc: (typeof npcs.current)[number]) => {
    const layout = layoutRef.current;
    const exit = layout.stageExitSpot;
    npc.facing = "SW";
    if (!exit) {
      npc.waypoints = undefined;
      npc.targetX = npc.homeX;
      npc.targetY = npc.homeY;
      return;
    }
    const floor = layout.stageExitFloorSpot ?? { x: exit.x, y: exit.y + 1 };
    npc.waypoints = [{ x: exit.x, y: exit.y }, { x: floor.x, y: floor.y }, { x: npc.homeX, y: npc.homeY }];
    npc.targetX = exit.x;
    npc.targetY = exit.y;
  };

  const advanceStageQueue = (_playerExitViaStairs = false) => {
    const layout = layoutRef.current;
    const prev = stagePerformerRef.current;
    if (prev && prev.isNpc) {
      const oldNpc = npcs.current.find((n) => n.id === prev.id);
      if (oldNpc) routeNpcOffStageViaExit(oldNpc);
    }
    const prevWasPlayer = prev?.id === "player";
    stagePerformerRef.current = null;

    const next = stageQueueRef.current.shift() ?? null;
    if (next && layout.stageSpot) {
      if (next.id === "player") {
        stagePerformerRef.current = { id: "player", name: next.name, isNpc: false };
        beginPlayerStageEntry();
        showToast("Your turn on stage! Pick a track from your Phone Music Catalog.");
        setPhoneApp("music");
        setModal("phone");
      } else {
        stagePerformerRef.current = {
          id: next.id,
          name: next.name,
          isNpc: true,
          endsAt: performance.now() + 22000,
          trackTitle: next.name + " Live Set"
        };
        const npc = npcs.current.find((n) => n.id === next.id);
        if (npc) routeNpcOntoStageFromRight(npc);
      }
    }
    positionQueueMembers();
    syncStageHud();
    // Performer finished / was voted out / left: walk the player off strictly via the back-left exit stairs.
    if (prevWasPlayer) beginPlayerStageExit();
  };

  const joinStageQueue = () => {
    if (locationRef.current.kind !== "venue") return;
    if (isPlayerStageLocked()) {
      if (playerStagePhaseRef.current === "exiting") notifyStageLocked();
      else {
        setPhoneApp("music");
        setModal("phone");
      }
      return;
    }
    const layout = layoutRef.current;
    if (!layout.stageSpot || !layout.queueSpots) return;
    standUp();
    const me = saveRef.current.avatar.displayName || "You";

    if (stagePerformerRef.current?.id === "player") {
      setPhoneApp("music");
      setModal("phone");
      return;
    }
    const existingIdx = stageQueueRef.current.findIndex((e) => e.id === "player");
    if (existingIdx >= 0) {
      showToast("You're #" + (existingIdx + 1) + " in the stage queue.");
      return;
    }
    // If stage & queue are empty, take the stage — entering strictly from the right-side stairs.
    if (!stagePerformerRef.current && stageQueueRef.current.length === 0) {
      stagePerformerRef.current = { id: "player", name: me, isNpc: false };
      beginPlayerStageEntry();
      syncStageHud();
      showToast("Your turn on stage! Entering from the right-side stairs. Pick a track to play.");
      setPhoneApp("music");
      setModal("phone");
      return;
    }
    if (stageQueueRef.current.length >= layout.queueSpots.length) {
      showToast("Stage queue is full right now — try again in a moment!");
      return;
    }
    stageQueueRef.current.push({ id: "player", name: me, isNpc: false });
    const pos = stageQueueRef.current.length - 1;
    const sp = layout.queueSpots[pos];
    walkPlayerToSpot(sp.x, sp.y, sp.facing);
    syncStageHud();
    showToast("Joined stage queue (#" + (pos + 1) + "). Click anywhere to leave.");
  };

  const leaveStageOrQueue = (silent = false) => {
    if (locationRef.current.kind !== "venue") return;
    if (playerStagePhaseRef.current === "exiting") return;
    if (stagePerformerRef.current?.id === "player") {
      if (liveRef.current) stopLive("left");
      const p = player.current;
      const onStageDeck = stageRestrictedTiles().has(tileKey(Math.round(p.x), Math.round(p.y)));
      // Still walking to the right-side stairs from the venue floor: cancel the entry in place.
      const cancelBeforeStage = playerStagePhaseRef.current === "entering" && !onStageDeck;
      advanceStageQueue(true);
      if (cancelBeforeStage) {
        p.path = [];
        setPlayerStagePhase("none");
      }
      if (!silent) showToast(cancelBeforeStage ? "Left the stage — queue advanced." : "Leaving stage by the left exit stairs — queue advanced.");
      return;
    }
    const idx = stageQueueRef.current.findIndex((e) => e.id === "player");
    if (idx >= 0) {
      stageQueueRef.current.splice(idx, 1);
      positionQueueMembers();
      syncStageHud();
      if (!silent) showToast("Left the stage queue.");
    }
  };

  // ------------- pointer on canvas
  const onCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointerDown.current = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
    ghostAtGestureStart.current = ghost.current ? { ...ghost.current } : null;
    if (movingVenuePropRef.current) {
      const g = screenToGrid(e.clientX, e.clientY);
      ghost.current = { x: Math.round(g.x), y: Math.round(g.y) };
    } else if (placingRef.current || movingRef.current) {
      // Touch has no hover: pressing shows / moves the ghost preview to that tile right away.
      if (e.pointerType !== "mouse") {
        const g = screenToGrid(e.clientX, e.clientY);
        setGhostTile(Math.round(g.x), Math.round(g.y));
      }
    }
  };

  const onCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "mouse" && canvasRef.current) {
      const wpt = screenToWorld(e.clientX, e.clientY);
      const pickMove = threeRef.current?.pickAt(e.clientX, e.clientY);
      const over = Boolean(pickMove?.door) || hitDoorAt(wpt.x, wpt.y);
      if (over !== doorHoverRef.current) {
        doorHoverRef.current = over;
        setDoorHover(over);
      }
      const rect = canvasRef.current.getBoundingClientRect();
      setDoorTip(over ? { x: e.clientX - rect.left, y: e.clientY - rect.top } : null);
      const overWall = !over && !pickMove?.characterId && !pickMove?.furnitureId && isEditableWallHit(e.clientX, e.clientY);
      canvasRef.current.style.cursor = over || overWall ? "pointer" : "";
      if (!over && !overWall && !placingRef.current && !movingRef.current) {
        const hg = screenToGrid(e.clientX, e.clientY);
        const hx = Math.round(hg.x);
        const hy = Math.round(hg.y);
        hoverTileRef.current = layoutRef.current.walkableTiles.has(tileKey(hx, hy)) ? { x: hx, y: hy } : null;
      } else {
        hoverTileRef.current = null;
      }
    }
    if (movingVenuePropRef.current) {
      const g = screenToGrid(e.clientX, e.clientY);
      ghost.current = { x: Math.round(g.x), y: Math.round(g.y) };
    } else if (placingRef.current || movingRef.current) {
      // Mouse hover and touch drags both slide the ghost preview across tiles in real time.
      if (e.pointerType === "mouse" || pointerDown.current) {
        const g = screenToGrid(e.clientX, e.clientY);
        setGhostTile(Math.round(g.x), Math.round(g.y));
      }
    }
  };

  const onCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pd = pointerDown.current;
    pointerDown.current = null;
    if (!pd || pd.id !== e.pointerId) return;
    const moved = Math.hypot(e.clientX - pd.x, e.clientY - pd.y);
    if (moved > 12) return;
    const g = screenToGrid(e.clientX, e.clientY);
    const tx = Math.round(g.x);
    const ty = Math.round(g.y);
    const loc = locationRef.current;

    // build mode (private room): preview first, commit only on a confirming tap/click
    if (placingRef.current || movingRef.current) {
      const before = ghostAtGestureStart.current;
      const alreadyPreviewedHere = !!before && before.x === tx && before.y === ty;
      if (!alreadyPreviewedHere) {
        // First tap on this tile only parks the translucent preview there.
        setGhostTile(tx, ty);
        return;
      }
      if (canEditRoomRef.current) confirmPlacement();
      return;
    }
    // Founder public-venue prop relocation
    if (movingVenuePropRef.current) {
      moveVenuePropTo(movingVenuePropRef.current, tx, ty);
      return;
    }
    const wpt = screenToWorld(e.clientX, e.clientY);

    const pick3d = threeRef.current?.pickAt(e.clientX, e.clientY);
    // Click any other character / NPC to open their public Player Profile Card
    const clickedNpc =
      (pick3d?.characterId && pick3d.characterId !== "player"
        ? npcs.current.find((n) => n.id === pick3d.characterId)
        : undefined) ??
      npcs.current.find((n) => {
        const c = gridToWorld(n.x, n.y);
        return Math.abs(wpt.x - c.x) <= 22 && wpt.y <= c.y + 8 && wpt.y >= c.y - 62;
      });
    if (clickedNpc) {
      const whereName =
        loc.kind === "venue"
          ? VENUES.find((v) => v.id === loc.venueId)?.name ?? "Public Venue"
          : findRoomById(loc.roomId)?.name ?? "Private Room";
      const isFr = saveRef.current.friends.some(
        (f) => f.name.toLowerCase() === clickedNpc.avatar.displayName.toLowerCase() && !saveRef.current.blockedIds.includes(f.id)
      );
      setProfileModal(buildNpcProfile(clickedNpc, whereName, isFr));
      return;
    }

    // Click the entrance door / beach gate / rooftop penthouse door to leave
    // In 3D the door mesh itself is the hit target. The legacy 2D door rectangle is a tall
    // box that also covers the open floor tiles beside the door, so only use it in 2D fallback.
    const doorHit = pick3d ? Boolean(pick3d.door) : hitDoorAt(wpt.x, wpt.y);
    if (doorHit) {
      if (selectedRef.current) setSelectedFurn(null);
      if (selectedVenuePropRef.current) setSelectedVenuePropId(null);
      if (isPlayerStageLocked()) {
        notifyStageLocked();
        return;
      }
      leaveStageOrQueue(true);
      goToDoor();
      return;
    }

    // Click a wall of your own private room to open the Walls & Floors customizer tab.
    if (loc.kind === "private" && canEditRoomRef.current) {
      let wallHit = false;
      if (pick3d) {
        // 3D raycast: characters, door, furniture and venue props are resolved first inside pickAt.
        wallHit = Boolean(pick3d.wall);
      } else if (!hitDoorAt(wpt.x, wpt.y) && hitWall2DAt(wpt.x, wpt.y)) {
        const seatOnWall = hitSeatAt(wpt.x, wpt.y);
        const furnOnWall = currentRoomFurniture().some((f) => {
          if (FURN_BY_ID.get(f.itemId)?.isFloorDecal) return false;
          const c = gridToWorld(f.x, f.y);
          const hSpan = f.itemId === "divider-full" ? 78 : 44;
          return Math.abs(wpt.x - c.x) <= TILE_W / 2 && wpt.y <= c.y + 6 && wpt.y >= c.y - hSpan;
        });
        wallHit = !seatOnWall && !furnOnWall;
      }
      if (wallHit) {
        if (selectedRef.current) setSelectedFurn(null);
        openWallsFloorsCatalogue();
        return;
      }
    }

    if (loc.kind === "private") {
      const furn = currentRoomFurniture();
      const canEdit = canEditRoomRef.current;
      const tileFurn = [...furn].reverse().find((f) => !FURN_BY_ID.get(f.itemId)?.isFloorDecal && getFurnitureFootprintTiles(f.itemId, f.x, f.y, f.rotation).some((ft) => ft.x === tx && ft.y === ty));
      // Which furniture is actually drawn under the pointer?
      // 3D: alpha-tested raycast against the illustrated sprite / model (transparent sprite
      // margins and contact shadows don't count). 2D fallback: the legacy body box, but only
      // when the ground tile under the pointer is not open floor OR the box belongs to the
      // furniture standing on that tile.
      const groundTileOpen =
        tileExists(tx, ty) &&
        !tileFurn &&
        layoutRef.current.tiles.some((t) => t.x === tx && t.y === ty);
      let visualFurn: (typeof furn)[number] | undefined;
      let seat = hitSeatAt(wpt.x, wpt.y);
      if (pick3d) {
        const opaqueId = threeRef.current?.pickFurnitureOpaque(e.clientX, e.clientY) ?? null;
        visualFurn = opaqueId ? furn.find((f) => f.instanceId === opaqueId) : undefined;
        // Seat hit boxes extend onto neighbouring floor; only honour them when the pointer is
        // on the seat's own tile or on the visible seat sprite.
        const seatNow = seat;
        if (seatNow) {
          const seatOwner = furn.find((f) => f.instanceId === seatNow.seatGroupId || (f.x === Math.round(seatNow.x) && f.y === Math.round(seatNow.y)));
          const onSeatTile = !!seatOwner && getFurnitureFootprintTiles(seatOwner.itemId, seatOwner.x, seatOwner.y, seatOwner.rotation).some((ft) => ft.x === tx && ft.y === ty);
          const onSeatSprite = !!seatOwner && visualFurn?.instanceId === seatOwner.instanceId;
          if (!onSeatTile && !onSeatSprite) seat = null;
        }
        if (!visualFurn && tileFurn) visualFurn = tileFurn;
      } else {
        const seatNow2 = seat;
        const bodyFurn = seatNow2
          ? furn.find((f) => f.instanceId === seatNow2.seatGroupId || (f.x === Math.round(seatNow2.x) && f.y === Math.round(seatNow2.y)))
          : [...furn].reverse().find((f) => {
              if (FURN_BY_ID.get(f.itemId)?.isFloorDecal) return false;
              const c = gridToWorld(f.x, f.y);
              const hSpan = f.itemId === "divider-full" ? 78 : 44;
              return Math.abs(wpt.x - c.x) <= TILE_W / 2 && wpt.y <= c.y + 6 && wpt.y >= c.y - hSpan;
            });
        visualFurn = tileFurn ?? bodyFurn;
        if (groundTileOpen && visualFurn && !(visualFurn.x === tx && visualFurn.y === ty)) {
          // 2D fallback: a body box spilling onto a neighbouring open floor tile shouldn't block walking
          // unless the pointer is clearly on the furniture art above its own tile. Keep selection when
          // the click is within the furniture tile diamond vertically? Use sprite alpha when available.
          const spriteHit = spritePixelHit2D(wpt.x, wpt.y, furn);
          if (spriteHit) visualFurn = spriteHit;
          else {
            visualFurn = undefined;
            seat = null;
          }
        }
      }
      const hit = visualFurn;

      if (seat) {
        goSit(seat);
        if (canEdit && hit) {
          setSelectedFurn(hit.instanceId);
        }
        return;
      }

      if (hit) {
        if (canEdit) {
          // One-click furniture selection in owned room: immediately shows Move, Rotate, Pick Up (+ Open DAW for Studio PC)
          setSelectedFurn(hit.instanceId);
          return;
        }
        if (hit.itemId === "studio-desk-pc") {
          showToast("Only the room owner can edit furniture here.");
        }
        return;
      }
      if (selectedRef.current) setSelectedFurn(null);
    } else {
      // Tap the venue stage or stage queue line to join the auto-advancing queue
      const onStageArea = layoutRef.current.tiles.some((t) => t.kind === "stage" && t.x === tx && t.y === ty);
      const onQueueArea = (layoutRef.current.queueSpots ?? []).some((qs) => Math.hypot(g.x - qs.x, g.y - qs.y) <= 0.72);
      if (onStageArea || onQueueArea) {
        setSelectedVenuePropId(null);
        if (isPlayerStageLocked()) {
          notifyStageLocked();
          return;
        }
        joinStageQueue();
        return;
      }

      // Tap a venue lounge seat / couch / chair / lounger to walk over & sit
      const seat = hitSeatAt(wpt.x, wpt.y);
      if (seat) {
        if (isPlayerStageLocked()) {
          notifyStageLocked();
          return;
        }
        leaveStageOrQueue(true);
        goSit(seat);
        if (isFounder) {
          const seatProp = layoutRef.current.props.find(
            (p) => MOVABLE_VENUE_PROP_KINDS.has(p.kind) && p.x === Math.round(seat.x) && p.y === Math.round(seat.y)
          );
          if (seatProp) setSelectedVenuePropId(seatProp.id);
        }
        return;
      }

      // Founder-only: one-click public venue furniture selection (tables, speakers, lamps, plants, palms)
      if (isFounder) {
        const hitProp = [...layoutRef.current.props].reverse().find((p) => {
          if (!MOVABLE_VENUE_PROP_KINDS.has(p.kind)) return false;
          if (p.x === tx && p.y === ty) return true;
          const c = gridToWorld(p.x, p.y);
          return Math.abs(wpt.x - c.x) <= TILE_W / 2 && wpt.y <= c.y + 8 && wpt.y >= c.y - 44;
        });
        if (hitProp) {
          setSelectedVenuePropId(hitProp.id);
          return;
        }
      }
      if (selectedVenuePropRef.current) setSelectedVenuePropId(null);
    }

    // On stage (entering / performing / exiting): manual tap-to-move is disabled.
    if (isPlayerStageLocked()) {
      notifyStageLocked();
      return;
    }
    // Click off the chair / stage / queue: leave the queue (if queued) and walk to tapped tile
    leaveStageOrQueue(true);
    const wasSitting = playerActionRef.current === "sit";
    standUp();
    pendingDoorRef.current = false;
    if (saveRef.current.settings.controlMode === "tap" || wasSitting) {
      walkTo(tx, ty);
    } else {
      target.current = { x: tx, y: ty, t: performance.now() / 1000 };
    }
  };

  // ------------- joystick
  const joyRefEl = useRef<HTMLDivElement | null>(null);
  const updateJoy = (clientX: number, clientY: number) => {
    const el = joyRefEl.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const max = rect.width / 2 - 20;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    setJoyKnob({ x: dx, y: dy });
    const nx = dx / max;
    const ny = dy / max;
    joy.current.x = Math.hypot(nx, ny) < 0.12 ? 0 : nx;
    joy.current.y = Math.hypot(nx, ny) < 0.12 ? 0 : ny;
  };
  const onJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isPlayerStageLocked()) {
      notifyStageLocked();
      return;
    }
    joy.current.active = true;
    joy.current.id = e.pointerId;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    updateJoy(e.clientX, e.clientY);
    player.current.path = [];
  };
  const onJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joy.current.active && e.pointerId === joy.current.id) updateJoy(e.clientX, e.clientY);
  };
  const onJoyUp = () => {
    joy.current.active = false;
    joy.current.x = 0;
    joy.current.y = 0;
    setJoyKnob({ x: 0, y: 0 });
  };

  // ------------- chat
  const sendChat = (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = chatInput.trim().slice(0, 200);
    if (!text) return;
    const nowMs = Date.now();
    chatTimestampsRef.current = chatTimestampsRef.current.filter((ts) => nowMs - ts < 4000);
    if (chatTimestampsRef.current.length >= 3) {
      showToast("Slow down — max 3 chat messages every 4 seconds.");
      return;
    }
    chatTimestampsRef.current.push(nowMs);
    setChatInput("");
    const now = performance.now();
    bubbles.current.player = [
      ...bubbles.current.player.filter((b) => b.until > now).slice(-2),
      { id: uid("pb"), text, createdAt: now, until: now + 5400 }
    ];
    const me = saveRef.current.avatar.displayName || "You";
    const listeners = npcs.current.filter((n) => isWithinProximity(player.current.x, player.current.y, n.x, n.y));
    pushChat({ senderId: "me", senderName: me, text, heardByCount: listeners.length });
    setChatOpen(true);
    if (listeners.length === 0) {
      const others = locationRef.current.kind === "private" ? "No one in your room" : "No one";
      pushChat({
        senderId: "system",
        senderName: "Proximity",
        text: others + " is within 1–2 units, so nobody heard that. Move closer to chat!",
        isSystem: true
      });
      return;
    }
    listeners.forEach((n, i) => {
      window.setTimeout(() => {
        if (!npcs.current.includes(n)) return;
        const blocked = saveRef.current.blockedIds ?? [];
        const muted = saveRef.current.mutedIds ?? [];
        const vMuted = locationRef.current.kind === "venue" ? (venueMutedRef.current[locationRef.current.venueId] ?? []) : [];
        const lowerName = n.avatar.displayName.toLowerCase();
        if (blocked.includes(n.id) || blocked.includes(lowerName) || muted.includes(n.id) || muted.includes(lowerName) || vMuted.includes(n.id) || vMuted.includes(lowerName)) return;
        if (!isWithinProximity(player.current.x, player.current.y, n.x, n.y)) return;
        const reply = n.replies[Math.floor(Math.random() * n.replies.length)];
        const rNow = performance.now();
        n.bubbleText = reply;
        n.bubbleUntil = rNow + 5200;
        n.bubbles = [
          ...(n.bubbles ?? []).filter((b) => b.until > rNow).slice(-2),
          { id: uid("nb"), text: reply, createdAt: rNow, until: rNow + 5200 }
        ];
        pushChat({ senderId: n.id, senderName: n.avatar.displayName, text: reply });
      }, 900 + i * 1100);
    });
  };

  // ------------- live tracks & voting
  const stopLive = useCallback((reason: "completed" | "downvotes" | "stopped" | "left", downvotes = 0) => {
    const cur = liveRef.current;
    musicEngine.stop();
    if (!cur) return;
    liveRef.current = null;
    setLive(null);
    setLiveStep(-1);
    setLiveProgress(0);
    pulse.current = 0;
    if (reason === "downvotes") {
      showToast("“" + cur.track.title + "” was pulled after " + downvotes + " downvotes.");
      pushChat({ senderId: "system", senderName: "Stage", text: "“" + cur.track.title + "” ended early — more than " + DOWNVOTE_CUTOFF + " downvotes (" + downvotes + ").", isSystem: true });
    } else if (reason === "completed") {
      showToast("“" + cur.track.title + "” finished · " + cur.upvotes + " upvotes · " + cur.downvotes + " downvotes");
    }
    if ((reason === "completed" || reason === "downvotes") && locationRef.current.kind === "venue" && stagePerformerRef.current?.id === "player") {
      advanceStageQueue(true);
    }
  }, [pushChat, showToast]);

  const playLive = useCallback(
    (track: StudioTrack) => {
      const loc = locationRef.current;
      const where = loc.kind === "venue" ? VENUES.find((v) => v.id === loc.venueId)?.name ?? "Venue" : saveRef.current.rooms.find((r) => r.id === loc.roomId)?.name ?? "Room";
      musicEngine.unlock();
      const lt: LiveTrack = { track, startedAt: performance.now(), upvotes: 0, downvotes: 0, myVote: null, where: where + (loc.kind === "venue" ? " Stage" : " Stereo") };
      liveRef.current = lt;
      setLive(lt);
      crowdTimer.current = 0;
      musicEngine.play(track.packId, track.bpm, track.pattern, Math.min(TRACK_MAX_SECONDS, track.durationSec), {
        onStep: (step, p) => {
          setLiveStep(step);
          pulse.current = Math.max(pulse.current * 0.6, p);
        },
        onProgress: (elapsed, dur) => setLiveProgress(Math.min(1, elapsed / dur)),
        onEnd: () => stopLive("completed")
      });
      setModal(null);
      pushChat({ senderId: "system", senderName: "Stage", text: "Now playing live: “" + track.title + "” (" + Math.min(TRACK_MAX_SECONDS, track.durationSec) + "s). Vote 👍 / 👎!", isSystem: true });
    },
    [pushChat, stopLive]
  );

  const applyVote = (who: "me" | "crowd", vote: "up" | "down") => {
    const cur = liveRef.current;
    if (!cur) return;
    let up = cur.upvotes;
    let down = cur.downvotes;
    let myVote = cur.myVote;
    let likeDelta = 0;
    let downDelta = 0;
    if (who === "me") {
      if (myVote === vote) return;
      if (myVote === "up") {
        up -= 1;
        likeDelta -= 1;
      }
      if (myVote === "down") {
        down -= 1;
        likeDelta += 1;
        downDelta -= 1;
      }
      myVote = vote;
    }
    if (vote === "up") {
      up += 1;
      likeDelta += 1;
    } else {
      down += 1;
      likeDelta -= 1;
      downDelta += 1;
    }
    const next = { ...cur, upvotes: up, downvotes: down, myVote };
    liveRef.current = next;
    setLive(next);
    const nowSec = performance.now() / 1000;
    if (who === "me") {
      voteBadgesRef.current.set("player", { kind: vote, startedAt: nowSec, until: nowSec + 2.5 });
    } else if (npcs.current.length > 0) {
      const voter = npcs.current[Math.floor(Math.random() * npcs.current.length)];
      voteBadgesRef.current.set(voter.id, { kind: vote, startedAt: nowSec, until: nowSec + 2.5 });
    }
    if (likeDelta !== 0 || downDelta !== 0) {
      const trackId = cur.track.id;
      setSave((s) => ({
        ...s,
        likes: Math.max(0, s.likes + likeDelta),
        earnedLikes: Math.max(0, s.earnedLikes + likeDelta),
        tracks: s.tracks.map((t) =>
          t.id === trackId
            ? {
                ...t,
                likes: Math.max(0, (t.likes ?? 0) + likeDelta),
                downvotes: Math.max(0, (t.downvotes ?? 0) + downDelta)
              }
            : t
        )
      }));
    }
    if (down > DOWNVOTE_CUTOFF) stopLive("downvotes", down);
  };

  // crowd simulation tick (called from loop)
  const crowdTick = (dt: number) => {
    const cur = liveRef.current;
    if (!cur) return;
    crowdTimer.current += dt;
    const interval = locationRef.current.kind === "venue" ? 0.75 : 1.6;
    if (crowdTimer.current < interval) return;
    crowdTimer.current = 0;
    const filled = cur.track.pattern.flat().filter(Boolean).length;
    const quality = Math.min(1, filled / 22); // fuller grooves earn more love
    const upChance = 0.35 + quality * 0.5;
    if (Math.random() < 0.85) applyVote("crowd", Math.random() < upChance ? "up" : "down");
  };

  // ------------- game loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let threeRenderer: ThreeSceneRenderer | null = null;
    if (canvasRef.current) {
      try {
        threeRenderer = new ThreeSceneRenderer(canvasRef.current);
        threeRef.current = threeRenderer;
        (window as unknown as { __studiofeed3D?: boolean }).__studiofeed3D = true;
      } catch (err) {
        console.warn("WebGL 3D unavailable, falling back to 2D IsoRenderer:", err);
        threeRenderer = null;
        threeRef.current = null;
        (window as unknown as { __studiofeed3D?: boolean }).__studiofeed3D = false;
      }
    }
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const pw = Math.round(rect.width * dpr);
        const ph = Math.round(rect.height * dpr);
        const ctx = threeRenderer ? null : canvas.getContext("2d");
        if (!threeRenderer && ctx) {
          if (canvas.width !== pw || canvas.height !== ph) {
            canvas.width = pw;
            canvas.height = ph;
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
        }
        if (threeRenderer || ctx) {
          const p = player.current;
          const speed = 3.4; // tiles / sec
          let vx = 0;
          let vy = 0;

          // keyboard (screen space)
          let sx = 0;
          let sy = 0;
          const k = keys.current;
          if (k.has("a") || k.has("arrowleft")) sx -= 1;
          if (k.has("d") || k.has("arrowright")) sx += 1;
          if (k.has("w") || k.has("arrowup")) sy -= 1;
          if (k.has("s") || k.has("arrowdown")) sy += 1;
          if (joy.current.active) {
            sx += joy.current.x;
            sy += joy.current.y;
          }
          // Stage lock: while entering / performing / exiting, ignore keyboard + joystick movement
          // entirely so the scripted right-entry / left-exit route keeps running.
          const stageLocked = locationRef.current.kind === "venue" && playerStagePhaseRef.current !== "none";
          const manual = !stageLocked && (sx !== 0 || sy !== 0);
          if (manual) {
            leaveStageOrQueue(true);
            pendingSeatRef.current = null;
            pendingDoorRef.current = false;
            const g = screenDirToGrid(sx, sy);
            const len = Math.hypot(g.x, g.y) || 1;
            const mag = Math.min(1, Math.hypot(sx, sy));
            vx = (g.x / len) * mag;
            vy = (g.y / len) * mag;
            p.path = [];
            p.pendingDesk = false;
          } else if (p.path.length > 0) {
            const wp = p.path[0];
            const dx = wp.x - p.x;
            const dy = wp.y - p.y;
            const d = Math.hypot(dx, dy);
            if (d < 0.08) {
              p.x = wp.x;
              p.y = wp.y;
              p.path.shift();
              if (p.path.length === 0 && p.pendingDesk) {
                p.pendingDesk = false;
                setModal("studio");
              } else if (p.path.length === 0 && pendingDoorRef.current) {
                pendingDoorRef.current = false;
                openExitPicker();
              } else if (p.path.length === 0 && pendingSeatRef.current) {
                const seat = pendingSeatRef.current;
                pendingSeatRef.current = null;
                p.x = seat.x;
                p.y = seat.y;
                p.facing = seat.facing;
                setAction("sit");
              }
            } else {
              vx = dx / d;
              vy = dy / d;
            }
          }

          p.moving = vx !== 0 || vy !== 0;
          if (p.moving) {
            if (playerActionRef.current !== "idle") {
              playerActionRef.current = "idle";
              setPlayerAction("idle");
            }
            const stepLen = speed * dt;
            const nx = p.x + vx * stepLen;
            const ny = p.y + vy * stepLen;
            const restrictedStage = stageRestrictedTiles();
            const scriptedStageWalk =
              locationRef.current.kind === "venue" &&
              (playerStagePhaseRef.current === "entering" || playerStagePhaseRef.current === "exiting");
            const canStand = (x: number, y: number) => {
              // allow smooth movement: the tile under the point must be walkable, or close to current tile
              const rx = Math.round(x);
              const ry = Math.round(y);
              // Stage deck + stage stairs: only the scripted right-entry / left-exit routes may cross.
              if (restrictedStage.has(tileKey(rx, ry))) return scriptedStageWalk;
              if (layoutRef.current.walkableTiles.has(tileKey(rx, ry))) return true;
              // seats can be walked onto when going to sit, and left when standing up
              const ps = pendingSeatRef.current;
              if (ps && ps.x === rx && ps.y === ry) return true;
              const ss = layoutRef.current.stageSpot;
              if (ss && ss.x === rx && ss.y === ry && stagePerformerRef.current?.id === "player") return true;
              if (seatTilesRef.current.has(tileKey(rx, ry)) && rx === Math.round(p.x) && ry === Math.round(p.y)) return true;
              return false;
            };
            if (canStand(nx, ny)) {
              p.x = nx;
              p.y = ny;
            } else if (canStand(nx, p.y)) {
              p.x = nx;
            } else if (canStand(p.x, ny)) {
              p.y = ny;
            } else if (!manual) {
              p.path = [];
            }
            // facing: convert grid direction to screen direction for the 8-way facing
            const a = gridToWorld(vx, vy);
            p.facing = vectorToDirection8(a.x, a.y);
            p.walkPhase += dt * 11;
          } else {
            p.walkPhase += dt * 2;
          }

          // Stage lock phase transitions: entry finished at the DJ booth / left exit finished on the floor.
          if (locationRef.current.kind === "venue" && p.path.length === 0 && !p.moving) {
            const phase = playerStagePhaseRef.current;
            const ss = layoutRef.current.stageSpot;
            if (phase === "entering" && ss && Math.hypot(p.x - ss.x, p.y - ss.y) < 0.2) {
              p.facing = ss.facing;
              setPlayerStagePhase("performing");
            } else if (phase === "exiting" && !stageRestrictedTiles().has(tileKey(Math.round(p.x), Math.round(p.y)))) {
              setPlayerStagePhase("none");
            }
          }

          // NPCs: smooth movement between home / queue / stage + auto-advancing NPC stage sets
          const t = now / 1000;
          if (locationRef.current.kind === "venue" && stagePerformerRef.current?.isNpc && stagePerformerRef.current.endsAt && now >= stagePerformerRef.current.endsAt) {
            advanceStageQueue();
          }
          for (const n of npcs.current) {
            n.phase += dt;
            if (n.waypoints && n.waypoints.length > 0 && Math.hypot(n.targetX - n.x, n.targetY - n.y) <= 0.06) {
              n.waypoints.shift();
              const wp = n.waypoints[0];
              if (wp) {
                n.targetX = wp.x;
                n.targetY = wp.y;
              } else {
                n.waypoints = undefined;
              }
            }
            const dx = n.targetX - n.x;
            const dy = n.targetY - n.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 0.04) {
              const step = Math.min(dist, 2.8 * dt);
              n.x += (dx / dist) * step;
              n.y += (dy / dist) * step;
            }
          }

          // camera follow
          // While the Studio PC is open on wide screens the Music Creator docks right, so shift the camera
          // to keep the Aura (wearing studio headphones) visible on the left side of the room.
          const studioShift = modalRef.current === "studio" && window.innerWidth >= 1100 ? 3.2 : 0;
          // Public venue sightline: bias slightly toward the back so iconic city landmarks, signage & chibi transit frame the stage.
          const roofCam = isRooftopVenueId(locationRef.current);
          const venueCam = locationRef.current.kind === "venue";
          const roofX = roofCam ? 6 : venueCam ? 2.5 : 0;
          const roofY = roofCam ? -3 : venueCam ? -2.8 : 0;
          camera.current.x += (p.x + studioShift + roofX - camera.current.x) * Math.min(1, dt * 6);
          camera.current.y += (p.y - studioShift + roofY - camera.current.y) * Math.min(1, dt * 6);

          // desk proximity
          const desk = layoutRef.current.deskPcTile;
          const nd = !!desk && gridDistance(p.x, p.y, desk.x, desk.y) <= 2.2;
          if (nd !== nearDeskRef.current) {
            nearDeskRef.current = nd;
            setNearDesk(nd);
          }

          // pulse decay
          refreshSeatTiles();
          pulse.current *= Math.pow(0.08, dt);
          crowdTick(dt);

          const s = saveRef.current;
          const loc = locationRef.current;
          const nowSec = now / 1000;
          const liveBeat = liveRef.current ? Math.min(1, 0.25 + pulse.current) : 0;
          const activeRoomForChat = loc.kind === "private" ? findRoomById(loc.roomId, s) : null;
          const chars: RenderCharacter[] = [];
          for (const n of npcs.current) {
            if (n.nextChatAt && now >= n.nextChatAt) {
              n.nextChatAt = now + (n.isInvitedFriend ? 5200 + Math.random() * 3800 : 8500 + Math.random() * 7500);
              let line = "";
              if (n.isInvitedFriend && activeRoomForChat) {
                const fIds = new Set(activeRoomForChat.furniture.map((f) => f.itemId));
                const compliments: string[] = [
                  "Obsessed with your studio setup!",
                  "Cozy vibes in here, love the decor!",
                  "This room layout is so clean!"
                ];
                if (fIds.has("lamp-lava")) compliments.push("That glowing lava lamp on the table is fire!");
                if (fIds.has("arcade-retro")) compliments.push("No way, a retro arcade cabinet?! Let's play!");
                if (fIds.has("vinyl-shelf")) compliments.push("That vinyl record shelf is such a vibe!");
                if (fIds.has("cooler-custom")) compliments.push("Cold drinks in the cooler — best host ever!");
                if (fIds.has("couch-plush-modular")) compliments.push("This plush modular sofa is SO comfy!");
                if (fIds.has("dance-tile-led")) compliments.push("These light-up dance tiles go crazy!");
                if (fIds.has("neon-music-art")) compliments.push("Loving that neon music-note wall art!");
                line = compliments[Math.floor(Math.random() * compliments.length)];
              } else if (loc.kind === "venue" && isWithinProximity(p.x, p.y, n.x, n.y)) {
                const pool = n.replies.length > 0 ? n.replies : ["This venue goes crazy!", "Who's up next on stage?", "Love the chibi vibes!"];
                line = pool[Math.floor(Math.random() * pool.length)];
              } else if (loc.kind === "venue" && Math.hypot(p.x - n.x, p.y - n.y) <= 7.5 && Math.random() < 0.45) {
                const ambient = liveRef.current
                  ? ["This beat is fire!", "Turn it up!", "Dropping a +1 Like!"]
                  : ["Love hanging out here!", "Check out the lounge props!", "Anyone dropping a 30s beat?"];
                line = ambient[Math.floor(Math.random() * ambient.length)];
              }
              if (line) {
                n.bubbleText = line;
                n.bubbleUntil = now + 5200;
                n.bubbles = [
                  ...(n.bubbles ?? []).filter((b) => b.until > now).slice(-2),
                  { id: uid("nb"), text: line, createdAt: now, until: now + 5200 }
                ];
              }
            }

            const vb = voteBadgesRef.current.get(n.id);
            const activeNpcBubbles = (n.bubbles ?? [])
              .filter((b) => b.until > now)
              .map((b) => ({ id: b.id, text: b.text, age: Math.max(0, (now - b.createdAt) / 1000) }));
            chars.push({
              id: n.id,
              x: n.x,
              y: n.y + Math.sin(n.phase * 0.8) * 0.03,
              facing: n.facing,
              avatar: n.avatar,
              isPlayer: false,
              moving: Math.hypot(n.targetX - n.x, n.targetY - n.y) > 0.12,
              walkPhase: n.phase * 2,
              action: n.sitting ? "sit" : stagePerformerRef.current?.id === n.id || liveRef.current ? "dance" : "idle",
              actionTime: n.phase,
              beatPulse: liveBeat,
              bubble: n.bubbleUntil > now ? n.bubbleText : undefined,
              bubbles: activeNpcBubbles,
              voteBadge: vb && vb.until > nowSec ? { kind: vb.kind, age: nowSec - vb.startedAt } : undefined
            });
          }
          const pbList = bubbles.current.player
            .filter((b) => b.until > now)
            .map((b) => ({ id: b.id, text: b.text, age: Math.max(0, (now - b.createdAt) / 1000) }));
          const pe = playerEmoteRef.current;
          const pvb = voteBadgesRef.current.get("player");
          chars.push({
            id: "player",
            x: p.x,
            y: p.y,
            facing: p.facing,
            avatar: s.avatar,
            isPlayer: true,
            moving: p.moving,
            walkPhase: p.walkPhase,
            action: playerActionRef.current,
            actionTime: Math.max(0, nowSec - actionStartRef.current),
            beatPulse: liveBeat,
            bubble: pbList.length > 0 ? pbList[pbList.length - 1].text : undefined,
            bubbles: pbList,
            emote: pe && pe.until > nowSec ? { id: pe.id, age: nowSec - pe.startedAt } : undefined,
            voteBadge: pvb && pvb.until > nowSec ? { kind: pvb.kind, age: nowSec - pvb.startedAt } : undefined,
            isAtStudioPc: modalRef.current === "studio"
          });

          const activeRoomObj = loc.kind === "private" ? findRoomById(loc.roomId, s) : null;
          const furniture = activeRoomObj?.furniture ?? [];
          const venue = loc.kind === "venue" ? VENUES.find((v) => v.id === loc.venueId) ?? VENUES[0] : null;
          const activeFriendsCount = s.friends.filter((f) => !s.blockedIds.includes(f.id) && !s.blockedIds.includes(f.name.toLowerCase())).length;
          const unlockedPlaquesNow = getUnlockedPlaques(s.earnedLikes, activeFriendsCount, s.founderAllPlaques);

          let ghostOpt = null as null | { itemId: string; x: number; y: number; rotation: number; valid: boolean; customColor?: string };
          if (ghost.current && (placingRef.current || movingRef.current)) {
            const movingObj = furniture.find((f) => f.instanceId === movingRef.current);
            const itemId = placingRef.current ?? movingObj?.itemId;
            if (itemId) {
              const rot = ghostRotRef.current;
              const gColor = placingRef.current ? (placingColorRef.current ?? s.backpackColors?.[itemId]) : movingObj?.customColor;
              ghostOpt = {
                itemId,
                x: ghost.current.x,
                y: ghost.current.y,
                rotation: rot,
                valid: canPlaceAt(itemId, ghost.current.x, ghost.current.y, movingRef.current, rot),
                customColor: gColor
              };
            }
          }

          const sceneOpts: RenderOptions = {
            layout: layoutRef.current,
            scene: venue ? { type: "venue", venue } : { type: "private", accent: "#a855f7", shape: activeRoomObj?.shape },
            furniture,
            characters: chars,
            camera: camera.current,
            zoom: zoomFor(rect.width, rect.height),
            time: t,
            audioPulse: liveRef.current ? Math.min(1, 0.25 + pulse.current) : 0.08 + 0.05 * Math.sin(t * 2),
            currentStep: -1,
            showProximityCircle: s.settings.showProximity,
            proximityRadius: PROXIMITY_MAX_UNITS,
            targetMarker:
              target.current && t - target.current.t < 1.2 && !(locationRef.current.kind === "venue" && playerStagePhaseRef.current !== "none")
                ? target.current
                : null,
            placementGhost: ghostOpt,
            movingFurnitureId: movingRef.current,
            selectedFurnitureId: selectedRef.current,
            selectedVenuePropId: selectedVenuePropRef.current,
            venueMoveGhost:
              ghost.current && movingVenuePropRef.current && locationRef.current.kind === "venue"
                ? {
                    x: ghost.current.x,
                    y: ghost.current.y,
                    valid: layoutRef.current.walkableTiles.has(tileKey(ghost.current.x, ghost.current.y))
                  }
                : null,
            highlightDesk: nd,
            doorHover: doorHoverRef.current,
            hoverTile: hoverTileRef.current,
            liveTrackTitle: liveRef.current?.track.title ?? (stagePerformerRef.current?.isNpc ? stagePerformerRef.current.trackTitle ?? null : null),
            stageQueueIds: stageQueueRef.current.map((e) => e.id),
            stagePerformerId: stagePerformerRef.current?.id ?? null,
            roomStyle: activeRoomObj?.style ?? DEFAULT_ROOM_STYLE,
            unlockedPlaques: unlockedPlaquesNow
          };
          if (threeRenderer) {
            const ov = overlayCanvasRef.current;
            let octx: CanvasRenderingContext2D | null = null;
            if (ov) {
              if (ov.width !== pw || ov.height !== ph) {
                ov.width = pw;
                ov.height = ph;
              }
              octx = ov.getContext("2d");
              if (octx) octx.setTransform(dpr, 0, 0, dpr, 0, 0);
            }
            threeRenderer.render(rect.width, rect.height, sceneOpts, octx);
          } else if (ctx) {
            renderScene(ctx, rect.width, rect.height, sceneOpts);
          }
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      if (threeRenderer) {
        threeRenderer.dispose();
        threeRenderer = null;
        threeRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ------------- economy actions
  const buyClothingItem = (category: WardrobeCategory, id: string, name: string, priceLikes: number) => {
    const key = clothingItemKey(category, id);
    setSave((s) => {
      const currentOwned = ensureOwnedClothingItems(s.ownedClothingItems, s.avatar, s.ownedClothing);
      const storedOwned = Array.isArray(s.ownedClothingItems) ? s.ownedClothingItems : [];
      if (currentOwned.includes(key)) {
        showToast(name + " is already in your Closet!");
        return s;
      }
      if (s.likes < priceLikes) {
        showToast("Need " + (priceLikes - s.likes) + " more Likes.");
        return s;
      }
      showToast("Bought " + name + " — Ready in your Room Closet!");
      return {
        ...s,
        likes: s.likes - priceLikes,
        ownedClothingItems: [...storedOwned, key]
      };
    });
  };

  const buyClothing = (id: string) => {
    const item = CLOTHING_CATALOG.find((c) => c.id === id);
    if (!item) return;
    const outfitPatch: Partial<AvatarConfig> = {
      clothingId: id,
      gender: item.gender,
      topStyle: item.topStyle ?? "hoodie",
      topColor: item.topColor,
      bottomStyle: item.bottomStyle ?? "joggers",
      bottomColor: item.bottomColor,
      shoeStyle: item.shoeStyle ?? "sneakers",
      shoeColor: item.shoeColor ?? "#ece9e2"
    };
    setSave((s) => {
      if (s.ownedClothing.includes(id)) return { ...s, avatar: { ...s.avatar, ...outfitPatch } };
      if (s.likes < item.priceLikes) {
        showToast("Need " + (item.priceLikes - s.likes) + " more Likes.");
        return s;
      }
      showToast("Unlocked " + item.name + "!");
      return { ...s, likes: s.likes - item.priceLikes, ownedClothing: [...s.ownedClothing, id], avatar: { ...s.avatar, ...outfitPatch } };
    });
  };

  // Online Catalogue "Walls and Floors": target the private room the player is in (if they own it), else their main studio.
  const catalogueTargetRoom = (() => {
    if (location.kind === "private") {
      const r = save.rooms.find((x) => x.id === location.roomId);
      if (r && canEditCurrentRoom) return r;
    }
    return save.rooms[0] ?? null;
  })();
  const catalogueRoomStyle: RoomStyle = { ...DEFAULT_ROOM_STYLE, ...(catalogueTargetRoom?.style ?? {}) };
  const applyRoomDesign = (
    kind: "wall" | "floor",
    patch: Partial<RoomStyle>,
    priceLikes: number,
    designKey: string,
    label: string
  ): boolean => {
    const target = catalogueTargetRoom;
    if (!target) {
      showToast("Create a studio room first to customize walls and floors.");
      return false;
    }
    if (priceLikes > 0 && save.likes < priceLikes) {
      showToast("Need " + (priceLikes - save.likes) + " more Likes.");
      return false;
    }
    setSave((s) => {
      const owned = s.ownedRoomDesigns ?? [];
      return {
        ...s,
        likes: s.likes - Math.max(0, priceLikes),
        ownedRoomDesigns: owned.includes(designKey) ? owned : [...owned, designKey],
        rooms: s.rooms.map((r) => (r.id === target.id ? { ...r, style: { ...DEFAULT_ROOM_STYLE, ...(r.style ?? {}), ...patch } } : r))
      };
    });
    showToast(
      (priceLikes > 0 ? "Bought " : "Applied ") + label + (kind === "wall" ? " walls" : " floor") + " for " + target.name +
        (priceLikes > 0 ? " (-" + priceLikes + " Likes)" : "") + "!"
    );
    return true;
  };

  const buyFurniture = (id: string, customColor?: string) => {
    const item = FURN_BY_ID.get(id);
    if (!item) return;
    const cleanColor = sanitizeHexColor(customColor);
    setSave((s) => {
      if (s.likes < item.priceLikes) {
        showToast("Need " + (item.priceLikes - s.likes) + " more Likes.");
        return s;
      }
      showToast(item.name + " — Added to Backpack!");
      const nextColors = cleanColor ? { ...(s.backpackColors ?? {}), [id]: cleanColor } : s.backpackColors;
      return {
        ...s,
        likes: s.likes - item.priceLikes,
        backpack: { ...s.backpack, [id]: (s.backpack[id] ?? 0) + 1 },
        ...(nextColors ? { backpackColors: nextColors } : {})
      };
    });
  };

  const setBackpackItemColor = (itemId: string, color?: string) => {
    const cleanColor = sanitizeHexColor(color);
    setSave((s) => {
      const next = { ...(s.backpackColors ?? {}) };
      if (cleanColor) next[itemId] = cleanColor;
      else delete next[itemId];
      return { ...s, backpackColors: next };
    });
  };

  const copyInviteLink = useCallback((target: { kind: "venue"; venueId: VenueId; label?: string } | { kind: "studio"; studioId: string; label?: string }) => {
    const base = "https://ovks13.github.io/studiofeed/";
    const url = target.kind === "venue"
      ? base + "?venue=" + encodeURIComponent(target.venueId)
      : base + "?studio=" + encodeURIComponent(target.studioId);
    const label = target.label ?? (target.kind === "venue" ? "venue" : "studio");
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(url).then(
        () => showToast("Copied invite link for " + label + "!"),
        () => showToast("Invite link: " + url)
      );
    } else {
      showToast("Invite link: " + url);
    }
  }, [showToast]);

  // Deep-link auto-routing on load: ?venue=<venueId> or ?studio=<studioId>
  useEffect(() => {
    if (deepLinkHandledRef.current) return;
    deepLinkHandledRef.current = true;
    try {
      const params = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#\/?\??/, ""));
      const venueParam = params.get("venue") ?? hashParams.get("venue");
      const studioParam = params.get("studio") ?? hashParams.get("studio");
      if (venueParam) {
        const resolved = resolveVenueId(venueParam);
        const vObj = VENUES.find((v) => v.id === resolved);
        if (vObj) {
          travel({ kind: "venue", venueId: vObj.id });
          showToast("Joined via invite link: " + vObj.name);
        }
      } else if (studioParam) {
        const found = saveRef.current.rooms.find((r) => r.id === studioParam);
        if (found) {
          travel({ kind: "private", roomId: found.id });
          showToast("Entered studio via invite link: " + found.name);
        } else {
          const home = defaultStartLocation(saveRef.current, account.email);
          if (home.kind === "private") {
            travel(home, false);
            showToast("Studio invite opened — entered " + (saveRef.current.rooms.find((r) => r.id === home.roomId)?.name ?? "your room"));
          }
        }
      }
    } catch {
      // ignore malformed URLs
    }
  }, []);

  const buyRoomSlot = () => {
    setSave((s) => {
      if (s.likes < EXTRA_ROOM_SLOT_COST) {
        showToast("Need " + (EXTRA_ROOM_SLOT_COST - s.likes) + " more Likes for a room slot.");
        return s;
      }
      showToast("Extra private room slot unlocked!");
      return { ...s, likes: s.likes - EXTRA_ROOM_SLOT_COST, roomSlots: s.roomSlots + 1 };
    });
  };

  // ------------- rooms
  const [newRoomName, setNewRoomName] = useState("");
  const [newRoomShape, setNewRoomShape] = useState<RoomShapeId>("square");
  const [editingRoom, setEditingRoom] = useState<string | null>(null);
  const [guestPreview, setGuestPreview] = useState<{ roomId: string; passcode: string; asFriend: boolean; name: string } | null>(null);

  const unlockPenthouseSuite = () => {
    const s = saveRef.current;
    if (s.penthouseUnlocked) {
      const existing = s.rooms.find((r) => r.shape === "penthouse");
      if (existing) {
        travel({ kind: "private", roomId: existing.id });
        return;
      }
    }
    if (!isFounder && s.likes < PENTHOUSE_UNLOCK_COST) {
      showToast(`Need ${PENTHOUSE_UNLOCK_COST} Likes to unlock the Penthouse Suite.`);
      return;
    }
    const phRoom: PrivateRoom = {
      id: uid("room"),
      name: "Penthouse Suite",
      shape: "penthouse",
      access: { mode: "open", passcode: "", vipGuestList: [], capacityLimit: 24 },
      furniture: createStarterRoomFurniture(),
      style: { ...DEFAULT_ROOM_STYLE, wallColor: "#243452", floorColor: "#8b6844", floorPattern: "herringbone" },
      ownerEmail: account.email,
      ownerName: s.avatar.displayName,
      createdAt: Date.now()
    };
    setSave((prev) => ({
      ...prev,
      likes: isFounder ? prev.likes : prev.likes - PENTHOUSE_UNLOCK_COST,
      penthouseUnlocked: true,
      roomSlots: Math.max(prev.roomSlots, prev.rooms.length + 1),
      rooms: [...prev.rooms, phRoom]
    }));
    showToast("Penthouse Suite unlocked! Panoramic 12 × 12 loft ready.");
    travel({ kind: "private", roomId: phRoom.id });
  };

  const toggleCallFriends = (forceState?: boolean) => {
    const loc = locationRef.current;
    if (loc.kind !== "private" || !canEditRoomRef.current) return;
    const next = typeof forceState === "boolean" ? forceState : !callFriendsRef.current;
    setCallFriendsOn(next);
    if (!next) {
      npcs.current = [];
      showToast("Your friends headed out. Call them back anytime!");
      return;
    }
    const room = findRoomById(loc.roomId, saveRef.current);
    const walkList = [...layoutRef.current.walkableTiles].map((k) => {
      const [x, y] = k.split(",").map(Number);
      return { x, y };
    });
    const seats = listSeats();
    const guestTemplates: { id: string; name: string; avatar: AvatarConfig; compliment: string }[] = [
      {
        id: "friend-guest-maya",
        name: "Maya",
        avatar: {
          displayName: "Maya",
          gender: "female",
          skinTone: "#f0c29e",
          bodySize: "slim",
          headShape: "round",
          faceStyle: "cheerful",
          hairStyle: "space-buns",
          hairColor: "#2d1f1a",
          clothingId: "street-hoodie",
          topStyle: "hoodie",
          topColor: "#ec4899",
          bottomStyle: "cargo",
          bottomColor: "#334155",
          shoeStyle: "sneakers",
          shoeColor: "#f8fafc",
          glasses: "round",
          hat: "none",
          jewelry: "none"
        },
        compliment: "Love the glowing lava lamp & cozy studio setup!"
      },
      {
        id: "friend-guest-kai",
        name: "Kai",
        avatar: {
          displayName: "Kai",
          gender: "male",
          skinTone: "#d89c72",
          bodySize: "athletic",
          headShape: "round",
          faceStyle: "happy",
          hairStyle: "textured-crop",
          hairColor: "#1f1814",
          clothingId: "street-hoodie",
          topStyle: "bomber",
          topColor: "#3b82f6",
          bottomStyle: "baggy",
          bottomColor: "#3b5578",
          shoeStyle: "hightops",
          shoeColor: "#fef08a",
          glasses: "none",
          hat: "backwards-snapback",
          hatColor: "#ef4444",
          jewelry: "gold-chain"
        },
        compliment: "This retro arcade cabinet & lounge vibe is fire!"
      },
      {
        id: "friend-guest-nova",
        name: "Nova",
        avatar: {
          displayName: "Nova",
          gender: "female",
          skinTone: "#8d5b3e",
          bodySize: "slim",
          headShape: "round",
          faceStyle: "wink",
          hairStyle: "high-ponytail",
          hairColor: "#3d261a",
          clothingId: "street-hoodie",
          topStyle: "puffer",
          topColor: "#14b8a6",
          bottomStyle: "skirt",
          bottomColor: "#594854",
          shoeStyle: "platform",
          shoeColor: "#1e293b",
          glasses: "none",
          hat: "beanie",
          hatColor: "#f59e0b",
          jewelry: "none"
        },
        compliment: "Obsessed with the decor in here! So comfy!"
      }
    ];
    const now = performance.now();
    const spawned = guestTemplates.map((g, idx) => {
      const seat = seats[idx];
      const spot = seat
        ? { x: seat.x, y: seat.y, sitting: true, facing: seat.facing }
        : (() => {
            const w = walkList[Math.min(walkList.length - 1, Math.floor((idx + 1) * walkList.length * 0.28))] ?? { x: 4, y: 5 };
            return { x: w.x, y: w.y, sitting: false, facing: "S" as Direction8 };
          })();
      const hasLava = room?.furniture.some((f) => f.itemId === "lamp-lava");
      const firstLine = idx === 0 && hasLava ? "Love the lava lamp stacked on the table!" : g.compliment;
      return {
        id: g.id,
        x: spot.x,
        y: spot.y,
        homeX: spot.x,
        homeY: spot.y,
        targetX: spot.x,
        targetY: spot.y,
        facing: spot.facing,
        avatar: g.avatar,
        sitting: spot.sitting,
        replies: [firstLine, "This room is such a vibe!", "Let's jam on the beats!"],
        phase: idx * 2.1,
        bubbleText: firstLine,
        bubbleUntil: now + 6200,
        bubbles: [{ id: uid("fb"), text: firstLine, createdAt: now, until: now + 6200 }],
        nextChatAt: now + 4500 + idx * 2400,
        isInvitedFriend: true
      };
    });
    npcs.current = spawned;
    showToast("Called 3 friends over to visit your studio!");
  };

  const createRoom = () => {
    const s = saveRef.current;
    if (s.rooms.length >= s.roomSlots) {
      showToast("Room limit reached (" + s.roomSlots + "). Buy an extra slot with Likes.");
      return;
    }
    if (newRoomShape === "penthouse" && !s.penthouseUnlocked && !isFounder) {
      showToast(`Unlock the Penthouse Suite for ${PENTHOUSE_UNLOCK_COST} Likes first!`);
      return;
    }
    const shape = ROOM_SHAPES.find((r) => r.id === newRoomShape)!;
    const room: PrivateRoom = {
      id: uid("room"),
      name: newRoomName.trim().slice(0, 28) || "My " + shape.name,
      shape: newRoomShape,
      access: { mode: "open", passcode: "", vipGuestList: [], capacityLimit: 12 },
      furniture: [],
      style: { ...DEFAULT_ROOM_STYLE },
      ownerEmail: account.email,
      ownerName: s.avatar.displayName,
      createdAt: Date.now()
    };
    setSave((p) => ({ ...p, rooms: [...p.rooms, room] }));
    setNewRoomName("");
    showToast(room.name + " created!");
  };

  const deleteRoom = (roomId: string) => {
    const room = saveRef.current.rooms.find((r) => r.id === roomId);
    if (!room) return;
    // return furniture to backpack
    setSave((s) => {
      const bp = { ...s.backpack };
      for (const f of room.furniture) bp[f.itemId] = (bp[f.itemId] ?? 0) + 1;
      return { ...s, backpack: bp, rooms: s.rooms.filter((r) => r.id !== roomId) };
    });
    if (locationRef.current.kind === "private" && locationRef.current.roomId === roomId) {
      const remaining = saveRef.current.rooms.filter((r) => r.id !== roomId);
      travel(defaultStartLocation({ ...saveRef.current, rooms: remaining }, account.email), false);
    }
    showToast("Room deleted; furniture returned to Backpack.");
  };

  const tryGuestEntry = (room: PrivateRoom) => {
    const gp = guestPreview;
    if (!gp) return;
    const name = gp.name.trim() || "Guest";
    const approved = doorbellsRef.current.length === 0; // not used
    void approved;
    switch (room.access.mode) {
      case "open":
        showToast(name + " walked in (Open).");
        break;
      case "friends":
        if (gp.asFriend) showToast(name + " entered — they're on your Friends list.");
        else showToast(name + " was turned away: Friends Only.");
        break;
      case "passcode":
        if (gp.passcode && gp.passcode === room.access.passcode) showToast(name + " entered with the correct passcode.");
        else showToast("Wrong passcode — " + name + " can't enter.");
        break;
      case "vip":
        if (room.access.vipGuestList.map((v) => v.toLowerCase()).includes(name.toLowerCase())) showToast(name + " is on the VIP list — welcome in!");
        else showToast(name + " is not on the VIP Guest List.");
        break;
      case "doorbell":
        setDoorbells((d) => [...d, { id: uid("db"), name }]);
        showToast(name + " rang the doorbell! Approve from the request.");
        break;
    }
    setGuestPreview(null);
  };

  // doorbell simulation for owned doorbell rooms
  useEffect(() => {
    const iv = window.setInterval(() => {
      const loc = locationRef.current;
      if (loc.kind !== "private") return;
      const room = saveRef.current.rooms.find((r) => r.id === loc.roomId);
      if (!room || room.access.mode !== "doorbell") return;
      if (doorbellsRef.current.length > 0) return;
      if (Math.random() < 0.35) {
        const f = FRIENDS[Math.floor(Math.random() * FRIENDS.length)];
        setDoorbells((d) => [...d, { id: uid("db"), name: f.name }]);
      }
    }, 25000);
    return () => window.clearInterval(iv);
  }, []);

  // ------------- furniture selection actions
  const selectedFurniture = currentRoom?.furniture.find((f) => f.instanceId === selectedFurn) ?? null;
  const rotateSelected = () => {
    if (!currentRoom || !selectedFurniture) return;
    const nextRot = ((selectedFurniture.rotation + 1) % 4) as 0 | 1 | 2 | 3;
    if (!canPlaceAt(selectedFurniture.itemId, selectedFurniture.x, selectedFurniture.y, selectedFurniture.instanceId, nextRot)) {
      showToast("Not enough floor squares to rotate there — move it first.");
      return;
    }
    updateRoom(currentRoom.id, (r) => ({
      ...r,
      furniture: r.furniture.map((f) => (f.instanceId === selectedFurniture.instanceId ? { ...f, rotation: nextRot } : f))
    }));
    if (playerActionRef.current === "sit") {
      const p = player.current;
      if (Math.hypot(p.x - selectedFurniture.x, p.y - selectedFurniture.y) < 1.2) {
        const seatDirs: Direction8[] = ["S", "E", "N", "W"];
        p.facing = seatDirs[nextRot];
      }
    }
  };
  const recolorSelected = (color?: string) => {
    if (!currentRoom || !selectedFurniture || !canEditCurrentRoom) return;
    const cleanColor = sanitizeHexColor(color);
    updateRoom(currentRoom.id, (r) => ({
      ...r,
      furniture: r.furniture.map((f) =>
        f.instanceId === selectedFurniture.instanceId
          ? { ...f, customColor: cleanColor }
          : f
      )
    }));
  };

  const pickupSelected = () => {
    if (!currentRoom || !selectedFurniture || !canEditCurrentRoom) return;
    const itemId = selectedFurniture.itemId;
    const savedColor = sanitizeHexColor(selectedFurniture.customColor);
    const stackedIds = new Set<string>();
    const stackedItemIds: string[] = [];
    if (isTableSurfaceItem(itemId)) {
      const tKeys = new Set(
        getFurnitureFootprintTiles(itemId, selectedFurniture.x, selectedFurniture.y, selectedFurniture.rotation).map((t) => tileKey(t.x, t.y))
      );
      for (const ff of currentRoom.furniture) {
        if (ff.instanceId !== selectedFurniture.instanceId && isTabletopPropItem(ff.itemId) && tKeys.has(tileKey(ff.x, ff.y))) {
          stackedIds.add(ff.instanceId);
          stackedItemIds.push(ff.itemId);
        }
      }
    }
    updateRoom(currentRoom.id, (r) => ({
      ...r,
      furniture: r.furniture.filter((f) => f.instanceId !== selectedFurniture.instanceId && !stackedIds.has(f.instanceId))
    }));
    setSave((s) => {
      const nextColors = savedColor ? { ...(s.backpackColors ?? {}), [itemId]: savedColor } : s.backpackColors;
      const bp = { ...s.backpack, [itemId]: (s.backpack[itemId] ?? 0) + 1 };
      for (const sid of stackedItemIds) bp[sid] = (bp[sid] ?? 0) + 1;
      return {
        ...s,
        backpack: bp,
        ...(nextColors ? { backpackColors: nextColors } : {})
      };
    });
    setSelectedFurn(null);
    setFurnColorOpen(false);
    showToast(stackedItemIds.length > 0 ? "Picked up table & stacked prop(s) into Backpack." : "Picked up into Backpack.");
  };

  // ------------- Founder-exclusive public venue furniture actions
  const selectedVenueProp =
    isFounder && location.kind === "venue" && selectedVenuePropId
      ? layoutRef.current.props.find((p) => p.id === selectedVenuePropId) ?? null
      : null;

  const rotateSelectedVenueProp = () => {
    if (!isFounder || location.kind !== "venue" || !selectedVenueProp) return;
    const vid = location.venueId;
    const nextFacing = ROTATE_DIR_CW[selectedVenueProp.facing ?? "S"];
    const nextVenueMap = {
      ...(venueOverridesRef.current[vid] ?? {}),
      [selectedVenueProp.id]: {
        x: selectedVenueProp.x,
        y: selectedVenueProp.y,
        facing: nextFacing
      }
    };
    setVenueOverrides((prev) => {
      const next: VenueOverridesMap = { ...prev, [vid]: nextVenueMap };
      venueOverridesRef.current = next;
      return next;
    });
    layoutRef.current = buildVenueLayout(vid, nextVenueMap);
    showToast("Rotated " + labelForVenueProp(selectedVenueProp));
  };

  const moveVenuePropTo = (propId: string, x: number, y: number) => {
    const loc = locationRef.current;
    if (!isFounder || loc.kind !== "venue") {
      setMovingVenuePropId(null);
      return;
    }
    const vid = loc.venueId;
    if (!layoutRef.current.walkableTiles.has(tileKey(x, y))) {
      showToast("Pick an open floor tile in the venue.");
      return;
    }
    const existing = layoutRef.current.props.find((p) => p.id === propId);
    const facing = existing?.facing;
    const nextVenueMap = {
      ...(venueOverridesRef.current[vid] ?? {}),
      [propId]: { x, y, ...(facing ? { facing } : {}) }
    };
    setVenueOverrides((prev) => {
      const next: VenueOverridesMap = { ...prev, [vid]: nextVenueMap };
      venueOverridesRef.current = next;
      return next;
    });
    layoutRef.current = buildVenueLayout(vid, nextVenueMap);
    setMovingVenuePropId(null);
    ghost.current = null;
    showToast("Moved venue furniture.");
  };
  // ------------- studio creator state
  const [studioPack, setStudioPack] = useState<MusicPackId>("rap-hiphop");
  const [studioPattern, setStudioPattern] = useState<boolean[][]>(() => clonePattern(MUSIC_PACKS[0].presetPattern));
  const [studioBpm, setStudioBpm] = useState(MUSIC_PACKS[0].defaultBpm);
  const [studioDuration, setStudioDuration] = useState(TRACK_MAX_SECONDS);
  const [studioTitle, setStudioTitle] = useState("");
  const [studioPlaying, setStudioPlaying] = useState(false);
  const [studioStep, setStudioStep] = useState(-1);
  const pack = MUSIC_PACKS.find((p) => p.id === studioPack)!;

  const selectPack = (id: MusicPackId) => {
    const p = MUSIC_PACKS.find((pp) => pp.id === id)!;
    setStudioPack(id);
    setStudioPattern(clonePattern(p.presetPattern));
    setStudioBpm(p.defaultBpm);
    if (studioPlaying) {
      musicEngine.stop();
      setStudioPlaying(false);
      setStudioStep(-1);
    }
  };

  const previewStudio = () => {
    if (studioPlaying) {
      musicEngine.stop();
      setStudioPlaying(false);
      setStudioStep(-1);
      return;
    }
    musicEngine.unlock();
    setStudioPlaying(true);
    musicEngine.play(studioPack, studioBpm, studioPattern, studioDuration, {
      onStep: (s) => setStudioStep(s),
      onEnd: () => {
        setStudioPlaying(false);
        setStudioStep(-1);
      }
    });
  };

  const saveTrack = (): StudioTrack | null => {
    if (!studioPattern.flat().some(Boolean)) {
      showToast("Add some beats before saving.");
      return null;
    }
    const track: StudioTrack = {
      id: uid("trk"),
      title: studioTitle.trim().slice(0, 40) || pack.shortName + " Jam " + (saveRef.current.tracks.length + 1),
      authorName: saveRef.current.avatar.displayName,
      packId: studioPack,
      bpm: studioBpm,
      durationSec: Math.min(TRACK_MAX_SECONDS, studioDuration),
      pattern: clonePattern(studioPattern),
      createdAt: Date.now()
    };
    setSave((s) => ({ ...s, tracks: [track, ...s.tracks] }));
    showToast("Saved “" + track.title + "” to your Phone Music Catalog.");
    return track;
  };

  const closeStudio = () => {
    if (studioPlaying) {
      musicEngine.stop();
      setStudioPlaying(false);
      setStudioStep(-1);
    }
    setModal(null);
  };

  // ------------- help
  const [reportCategory, setReportCategory] = useState("Bug");
  const [reportText, setReportText] = useState("");
  const submitReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportText.trim()) return;
    setSave((s) => ({ ...s, reports: [{ id: uid("rep"), category: reportCategory, text: reportText.trim().slice(0, 500), at: Date.now() }, ...s.reports] }));
    setReportText("");
    showToast("Thanks! Your report was submitted.");
  };

  const mySocialSettings: SocialSettings = {
    socialLinks: sanitizeSocialLinks(save.socialLinks),
    socialShareAudience: sanitizeSocialAudience(save.socialShareAudience)
  };

  const saveSocialSettings = (next: SocialSettings) => {
    const clean: SocialSettings = {
      socialLinks: sanitizeSocialLinks(next.socialLinks),
      socialShareAudience: sanitizeSocialAudience(next.socialShareAudience)
    };
    setSave((s) => ({ ...s, ...clean }));
    syncSocialLinksToServer(account.email, clean);
  };

  const openSocialManager = (platform: SocialPlatform | null) => {
    setSocialFocus(platform);
    setActiveDmFriendId(null);
    setPhoneApp("socials");
    setModal("phone");
  };

  /** Phone home screen social app icon: linked -> launch straight to my profile; otherwise open the link/open screen. */
  const handlePhoneSocialApp = (platform: SocialPlatform) => {
    const meta = socialPlatformMeta(platform);
    const link = mySocialSettings.socialLinks.find((l) => l.platform === platform);
    if (link) {
      openSocialUrl(link.url);
      showToast("Opening your " + meta.name + "...");
    } else {
      setSocialFocus(platform);
      setPhoneApp("socials");
    }
  };

  /** One-tap Add/Follow on another Aura's socials (or open my own). Marks Added/Following and hands off to the platform. */
  const handleSocialFollow = (profile: PublicPlayerProfile, link: SocialLink) => {
    const meta = socialPlatformMeta(link.platform);
    openSocialUrl(link.url);
    if (meta.copyable) {
      try { void navigator.clipboard?.writeText(link.handle).catch(() => undefined); } catch { /* clipboard unavailable */ }
      showToast(`Copied ${meta.inputLabel ?? meta.name} "${link.handle}" — opening ${meta.name}...`);
    }
    if (profile.isSelf) {
      if (meta.copyable) return;
      showToast("Opening your " + meta.name + "...");
      return;
    }
    const key = socialFollowKey(profile.displayName, link.platform);
    setSocialFollows((prev) => {
      const next = { ...prev, [key]: Date.now() };
      saveSocialFollows(account.email, next);
      return next;
    });
    notifySocialFollow({ fromEmail: account.email, targetId: profile.id, link });
    if (!meta.copyable) showToast(`${meta.verb === "Add" ? "Adding" : "Following"} ${socialHandleLabel(link)} on ${meta.name}...`);
  };

  const likes = save.likes;

  // Online Auras directory for the StudioFeed Navigation card (Auras tab)
  const navAuras = useMemo(() => {
    const blocked = save.blockedIds ?? [];
    const isBlocked = (id: string, name: string) => blocked.includes(id) || blocked.includes(name.toLowerCase());
    const friendNames = new Set(
      save.friends.filter((f) => !isBlocked(f.id, f.name)).map((f) => f.name.toLowerCase())
    );
    const list: (NavAuraEntry & { profile: PublicPlayerProfile })[] = [];
    const seen = new Set<string>();
    const selfWhere = currentVenue?.name ?? currentRoom?.name ?? "StudioFeed";
    const selfProfile = buildSelfProfile(account, save, selfWhere);
    list.push({
      key: "self",
      name: save.avatar.displayName,
      where: selfWhere,
      venueId: null,
      roomId: null,
      friendsCount: selfProfile.friendsCount,
      trackLikes: selfProfile.totalTrackLikes,
      isFriend: false,
      isSelf: true,
      avatar: save.avatar,
      profile: selfProfile
    });
    seen.add(save.avatar.displayName.toLowerCase());
    for (const venue of VENUES) {
      const layout = buildVenueLayout(venue.id);
      for (const npc of layout.npcs) {
        const name = npc.avatar.displayName;
        const lower = name.toLowerCase();
        if (seen.has(lower) || isBlocked(npc.id, name)) continue;
        seen.add(lower);
        const isFr = friendNames.has(lower);
        const profile = buildNpcProfile(npc, venue.name, isFr);
        list.push({
          key: "npc:" + npc.id,
          name,
          where: venue.name + " · " + venue.city.split(",")[0],
          venueId: venue.id,
          roomId: null,
          friendsCount: profile.friendsCount,
          trackLikes: profile.totalTrackLikes,
          isFriend: isFr,
          avatar: npc.avatar,
          profile
        });
      }
    }
    return list;
  }, [save, account, currentVenue, currentRoom]);
  const controlMode = save.settings.controlMode;
  const uiTheme = save.settings.uiTheme === "dark" ? "dark" : "light";
  useEffect(() => {
    document.documentElement.dataset.theme = uiTheme;
  }, [uiTheme]);
  const locationName = currentVenue ? currentVenue.name : currentRoom?.name ?? "StudioFeed";
  const locationAccent = currentVenue ? currentVenue.accentColor : "#a855f7";
  const backpackCount = Object.values(save.backpack).reduce((a, b) => a + b, 0);
  const activeFriendsList = save.friends.filter((f) => !save.blockedIds.includes(f.id) && !save.blockedIds.includes(f.name.toLowerCase()));
  const onlineFriendsCount = activeFriendsList.filter((f) => f.online).length;
  const unreadDmCount = activeFriendsList.reduce((acc, f) => acc + (dmState.unread[f.id] ?? 0), 0);
  const placedFurnitureCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of save.rooms) {
      for (const f of r.furniture) counts[f.itemId] = (counts[f.itemId] ?? 0) + 1;
    }
    return counts;
  }, [save.rooms]);
  const isMobile = viewport.w <= 640;
  void isMobile;
  const liveRemaining = live ? Math.max(0, Math.ceil(Math.min(TRACK_MAX_SECONDS, live.track.durationSec) * (1 - liveProgress))) : 0;

  // ================================================================ RENDER
  return (
    <div className="app-shell" data-theme={uiTheme}>
      <canvas
        ref={canvasRef}
        className="game-canvas"
        onPointerDown={onCanvasPointerDown}
        onPointerMove={onCanvasPointerMove}
        onPointerUp={onCanvasPointerUp}
        onPointerCancel={() => (pointerDown.current = null)}
      />
      <canvas ref={overlayCanvasRef} className="game-canvas-overlay" />

      {/* Top HUD */}
      <div className="top-hud">
        <div className="hud-pill-group">
          <button className="glass-pill" onClick={() => { setWorldTab(location.kind === "private" ? "rooms" : "venues"); setModal("world"); }}>
            <span className="venue-badge-dot" style={{ background: locationAccent, color: locationAccent }} />
            {locationName}
          </button>
          <button
            className="glass-pill"
            onClick={() =>
              location.kind === "venue"
                ? copyInviteLink({ kind: "venue", venueId: location.venueId, label: locationName })
                : copyInviteLink({ kind: "studio", studioId: location.roomId, label: locationName })
            }
            title="Copy direct invite link to this room or venue"
          >
            <Link2 size={13} color="#38bdf8" /> Share Link
          </button>
          <button
            className="glass-pill profile-pill"
            onClick={() =>
              setProfileModal(
                buildSelfProfile(account, save, currentVenue?.name ?? currentRoom?.name ?? "StudioFeed")
              )
            }
            title="View your public profile, friends & combined track likes"
          >
            {isFounder ? <Crown size={14} color="#fbbf24" /> : <User size={14} color="#38bdf8" />}
            <span>{save.avatar.displayName}</span>
            {isFounder && <span className="hud-founder-tag">FOUNDER</span>}
          </button>
          <span className="glass-pill likes-pill"><Heart size={14} fill="#f43f5e" color="#f43f5e" /> {likes.toLocaleString()}</span>
          <button
            className={"glass-pill" + (save.settings.showProximity ? " active" : "")}
            onClick={() => setSave((s) => ({ ...s, settings: { ...s.settings, showProximity: !s.settings.showProximity } }))}
            title="Toggle 2-unit proximity circle"
          >
            <Radio size={14} /> 2-unit chat
          </button>
          <button
            className="glass-pill"
            onClick={() => setSave((s) => ({ ...s, settings: { ...s.settings, controlMode: s.settings.controlMode === "tap" ? "joystick" : "tap" } }))}
            title="Switch movement control"
          >
            {controlMode === "tap" ? "👆 Tap to Move" : "🕹️ Joystick"}
          </button>
          <button className="glass-pill icon-only" onClick={() => setSave((s) => ({ ...s, settings: { ...s.settings, muted: !s.settings.muted } }))} aria-label="Mute">
            {save.settings.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <button
            className="glass-pill icon-only"
            onClick={() => setSave((s) => ({ ...s, settings: { ...s.settings, uiTheme: s.settings.uiTheme === "dark" ? "light" : "dark" } }))}
            aria-label={uiTheme === "dark" ? "Switch to Light UI" : "Switch to Dark UI"}
            title={uiTheme === "dark" ? "Switch to Light UI" : "Switch to Dark UI"}
          >
            {uiTheme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
          </button>
          <button className="glass-pill icon-only" onClick={() => setModal("settings")} aria-label="Settings"><Settings size={15} /></button>
        </div>

        {location.kind === "private" && currentRoom && (
          <div className="hud-pill-group" style={{ marginTop: "6px" }}>
            {canEditCurrentRoom ? (
              <button
                className={"glass-pill" + (paintPanelOpen ? " active-pill" : "")}
                style={{ fontSize: "12px" }}
                onClick={() => setPaintPanelOpen((v) => !v)}
              >
                <Paintbrush size={13} /> Paint &amp; Style
              </button>
            ) : (
              <span className="glass-pill" style={{ fontSize: "12px", opacity: 0.85 }}>
                <Lock size={12} /> Visiting {currentRoom.ownerName ?? "Friend"}'s Room (View Only)
              </span>
            )}
            <button
              className="glass-pill"
              style={{ fontSize: "12px" }}
              onClick={() => setModal("plaques")}
            >
              <Award size={13} color="#fbbf24" /> Plaques ({getUnlockedPlaques(save.earnedLikes, save.friends.filter((f) => !save.blockedIds.includes(f.id) && !save.blockedIds.includes(f.name.toLowerCase())).length, save.founderAllPlaques).length}/{PLAQUE_MILESTONES.length})
            </button>
          </div>
        )}

        {location.kind === "venue" && Boolean(layoutRef.current.stageSpot) && (
          <div className="hud-pill-group" style={{ marginTop: "6px" }}>
            <span className="glass-pill" style={{ fontSize: "12px", gap: "8px" }}>
              <Music size={13} color={locationAccent} />
              {stageHud.performerId === "player" ? (
                <strong style={{ color: "#fde68a" }}>Your turn on stage!</strong>
              ) : stageHud.performerName ? (
                <>
                  <span>On Stage: <strong>{stageHud.performerName}</strong></span>
                  <span style={{ opacity: 0.5 }}>·</span>
                  <span>Queue: <strong>{stageHud.queueIds.length}</strong></span>
                </>
              ) : (
                <span>Stage Open</span>
              )}
              {stageHud.playerQueuePos >= 0 && (
                <span style={{ color: "#38bdf8", fontWeight: 700 }}>· You: #{stageHud.playerQueuePos + 1}</span>
              )}
            </span>
            {playerStagePhase === "exiting" ? (
              <span className="glass-pill stage-lock-pill" data-testid="stage-lock-indicator" data-stage-phase="exiting" style={{ fontSize: "12px" }}>
                🔒 Exiting stage by the left stairs…
              </span>
            ) : stageHud.performerId === "player" || playerStagePhase !== "none" ? (
              <>
                <span className="glass-pill stage-lock-pill" data-testid="stage-lock-indicator" data-stage-phase={playerStagePhase} style={{ fontSize: "12px" }}>
                  🔒 Movement locked on stage
                </span>
                <button className="glass-pill" style={{ fontSize: "12px" }} onClick={() => leaveStageOrQueue(false)}>
                  Leave Stage
                </button>
              </>
            ) : stageHud.playerQueuePos >= 0 ? (
              <button className="glass-pill" style={{ fontSize: "12px" }} onClick={() => leaveStageOrQueue(false)}>
                Leave Queue
              </button>
            ) : (
              <button className="glass-pill" style={{ fontSize: "12px", borderColor: locationAccent + "88" }} onClick={joinStageQueue}>
                Join Stage Queue
              </button>
            )}
          </div>
        )}

        {live && (
          <div className="stage-card">
            <div className="stage-card-row">
              <div style={{ minWidth: 0 }}>
                <div className="stage-track-title">🎶 {live.track.title}</div>
                <div className="stage-track-sub">{live.where} · {MUSIC_PACKS.find((p) => p.id === live.track.packId)?.shortName} · {live.track.bpm} BPM</div>
              </div>
              <div className="countdown">{liveRemaining}s</div>
            </div>
            <div className="progress-track"><div className="progress-fill" style={{ width: liveProgress * 100 + "%" }} /></div>
            <div className="vote-row">
              <button className={"vote-btn up" + (live.myVote === "up" ? " voted" : "")} onClick={() => applyVote("me", "up")}>
                <ThumbsUp size={14} /> {live.upvotes}
              </button>
              <span className="stage-track-sub">👎 &gt;{DOWNVOTE_CUTOFF} ends track · 👍 = +1 Like</span>
              <button className={"vote-btn down" + (live.myVote === "down" ? " voted" : "")} onClick={() => applyVote("me", "down")}>
                <ThumbsDown size={14} /> {live.downvotes}
              </button>
              <span className="vote-net-pill" title="Dislikes deduct from net track likes">
                Net {live.upvotes - live.downvotes >= 0 ? "+" : ""}{live.upvotes - live.downvotes}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Build mode banner */}
      {(placingItem || movingFurn) && (() => {
        const movingObj = movingFurn ? currentRoom?.furniture.find((f) => f.instanceId === movingFurn) : undefined;
        const previewItemId = placingItem ?? movingObj?.itemId ?? null;
        const previewValid = !!previewTile && !!previewItemId && canPlaceAt(previewItemId, previewTile.x, previewTile.y, movingFurn, ghostRotRef.current);
        const previewName = previewItemId ? FURN_BY_ID.get(previewItemId)?.name ?? "furniture" : "furniture";
        return (
          <div className="action-banner placement-preview-bar" role="toolbar" aria-label="Furniture placement preview">
            <span className="placement-preview-label">
              {previewName}
              <small>{previewTile ? (previewValid ? " · tap Place Here" : " · blocked spot") : " · tap a floor tile to preview"}</small>
            </span>
            <button className="btn-primary" data-testid="preview-place-here" disabled={!previewValid} onClick={() => confirmPlacement()}>Place Here</button>
            <button className="btn-secondary" data-testid="preview-rotate" onClick={() => setGhostRot((r) => (r + 1) % 4)}><RotateCw size={14} /> Rotate</button>
            <button className="btn-secondary" data-testid="preview-cancel" onClick={() => cancelPlacement()}>Cancel</button>
          </div>
        );
      })()}

      {/* One-click furniture selection actions (Move, Rotate, Color, Pick Up — owner-only) */}
      {selectedFurniture && canEditCurrentRoom && !movingFurn && !placingItem && (
        <div className="action-banner furn-action-wrap">
          <div className="furn-action-row">
            <span>{FURN_BY_ID.get(selectedFurniture.itemId)?.name}</span>
            {selectedFurniture.itemId === "studio-desk-pc" && (
              <button className="btn-primary" onClick={() => { setSelectedFurn(null); setFurnColorOpen(false); setModal("studio"); }}><Monitor size={14} /> Open DAW</button>
            )}
            <button className="btn-secondary" onClick={() => { setFurnColorOpen(false); setMovingFurn(selectedFurniture.instanceId); setGhostRot(selectedFurniture.rotation); ghost.current = { x: selectedFurniture.x, y: selectedFurniture.y }; setPreviewTile({ x: selectedFurniture.x, y: selectedFurniture.y }); }}><Move size={14} /> Move</button>
            <button className="btn-secondary" onClick={rotateSelected}><RotateCw size={14} /> Rotate</button>
            <button className={"btn-secondary" + (furnColorOpen ? " active-btn" : "")} onClick={() => setFurnColorOpen((v) => !v)}><Palette size={14} /> Color</button>
            <button className="btn-secondary" onClick={pickupSelected}><PackageOpen size={14} /> Pick Up</button>
            <button className="modal-close" onClick={() => { setSelectedFurn(null); setFurnColorOpen(false); }} aria-label="Deselect"><X size={16} /></button>
          </div>
          {furnColorOpen && (
            <div className="furn-color-popover" role="group" aria-label="Recolor placed furniture">
              <div className="bp-swatch-row compact">
                {FURNITURE_COLOR_SWATCHES.map((sw) => {
                  const isAct = (selectedFurniture.customColor ?? "").toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      className={"bp-swatch sm" + (isAct ? " active" : "")}
                      style={{ background: sw.hex }}
                      title={sw.name}
                      onClick={() => recolorSelected(sw.hex)}
                    />
                  );
                })}
              </div>
              <div className="furn-color-pop-actions">
                <label className="bp-hex-picker compact">
                  <input
                    type="color"
                    value={selectedFurniture.customColor ?? FURN_BY_ID.get(selectedFurniture.itemId)?.primaryColor ?? "#6b8f71"}
                    onChange={(e) => recolorSelected(e.target.value)}
                    aria-label="In-room custom furniture color"
                  />
                  <span>Hex</span>
                </label>
                {selectedFurniture.customColor && (
                  <button type="button" className="bp-reset-color" onClick={() => recolorSelected(undefined)}>
                    <RotateCcw size={11} /> Reset
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Founder-exclusive public venue furniture editing */}
      {selectedVenueProp && isFounder && !movingVenuePropId && (
        <div className="action-banner founder-float-bar">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Crown size={14} color="#fbbf24" /> {labelForVenueProp(selectedVenueProp)}
          </span>
          <button
            className="btn-secondary"
            onClick={() => {
              setMovingVenuePropId(selectedVenueProp.id);
              ghost.current = { x: selectedVenueProp.x, y: selectedVenueProp.y };
            }}
          >
            <Move size={14} /> Move
          </button>
          <button className="btn-secondary" onClick={rotateSelectedVenueProp}>
            <RotateCw size={14} /> Rotate
          </button>
          <button className="modal-close" onClick={() => setSelectedVenuePropId(null)} aria-label="Deselect">
            <X size={16} />
          </button>
        </div>
      )}

      {movingVenuePropId && isFounder && (
        <div className="action-banner founder-float-bar">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Crown size={14} color="#fbbf24" /> Click any open floor tile to move venue furniture
          </span>
          <button className="btn-secondary" onClick={() => { setMovingVenuePropId(null); ghost.current = null; }}>Cancel</button>
        </div>
      )}

      {/* Floating Private Room Paint & Style Panel */}
      {location.kind === "private" && currentRoom && paintPanelOpen && !modal && (
        <div className="paint-drawer" role="dialog" aria-label="Room Paint and Style">
          <div className="paint-drawer-head">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700 }}>
              <Paintbrush size={15} color="#38bdf8" /> Room Paint &amp; Style
            </span>
            <button
              type="button"
              className="btn-secondary paint-catalogue-btn"
              style={{ fontSize: "11px", marginLeft: "auto", marginRight: "6px" }}
              onClick={() => {
                setPaintPanelOpen(false);
                setCatalogueStart("walls");
                setCatalogueNonce((n) => n + 1);
                setPhoneApp("chair");
                setModal("phone");
              }}
            >
              Walls and Floors Catalogue
            </button>
            <button className="modal-close" onClick={() => setPaintPanelOpen(false)} aria-label="Close paint panel"><X size={16} /></button>
          </div>
          {(() => {
            const st: RoomStyle = { ...DEFAULT_ROOM_STYLE, ...(currentRoom.style ?? {}) };
            const patchStyle = (patch: Partial<RoomStyle>) =>
              updateRoom(currentRoom.id, (r) => ({ ...r, style: { ...DEFAULT_ROOM_STYLE, ...(r.style ?? {}), ...patch } }));
            return (
              <div className="paint-drawer-body">
                <div className="paint-section">
                  <div className="paint-label-row">
                    <span>Wall Color</span>
                    <label className="paint-picker-btn" title="Custom wall color">
                      <input
                        type="color"
                        value={st.wallColor}
                        onChange={(e) => patchStyle({ wallColor: e.target.value })}
                      />
                      <span>Custom</span>
                    </label>
                  </div>
                  <div className="paint-swatches">
                    {ROOM_WALL_SWATCHES.map((sw) => (
                      <button
                        key={sw.id}
                        type="button"
                        className={"paint-swatch" + (st.wallColor.toLowerCase() === sw.hex.toLowerCase() ? " active" : "")}
                        style={{ background: sw.hex }}
                        title={sw.label}
                        onClick={() => patchStyle({ wallColor: sw.hex })}
                      />
                    ))}
                  </div>
                  <div className="paint-patterns">
                    {WALL_PATTERNS.map((wp) => (
                      <button
                        key={wp.id}
                        type="button"
                        className={"chip" + (st.wallPattern === wp.id ? " active" : "")}
                        onClick={() => patchStyle({ wallPattern: wp.id as WallPatternId })}
                      >
                        {wp.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="paint-section">
                  <div className="paint-label-row">
                    <span>Floor Color</span>
                    <label className="paint-picker-btn" title="Custom floor color">
                      <input
                        type="color"
                        value={st.floorColor}
                        onChange={(e) => patchStyle({ floorColor: e.target.value })}
                      />
                      <span>Custom</span>
                    </label>
                  </div>
                  <div className="paint-swatches">
                    {ROOM_FLOOR_SWATCHES.map((sw) => (
                      <button
                        key={sw.id}
                        type="button"
                        className={"paint-swatch" + (st.floorColor.toLowerCase() === sw.hex.toLowerCase() ? " active" : "")}
                        style={{ background: sw.hex }}
                        title={sw.label}
                        onClick={() => patchStyle({ floorColor: sw.hex })}
                      />
                    ))}
                  </div>
                  <div className="paint-patterns">
                    {FLOOR_PATTERNS.map((fp) => (
                      <button
                        key={fp.id}
                        type="button"
                        className={"chip" + (st.floorPattern === fp.id ? " active" : "")}
                        onClick={() => patchStyle({ floorPattern: fp.id as FloorPatternId })}
                      >
                        {fp.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Studio PC prompt */}
      {nearDesk && !modal && !placingItem && (
        <button className={"desk-prompt" + (chatOpen ? " chat-open" : "")} onClick={() => setModal("studio")}>
          <Monitor size={16} /> Open Studio PC
        </button>
      )}

      {/* Doorbell requests */}
      {doorbells.length > 0 && location.kind === "private" && (
        <div className="doorbell-stack">
          {doorbells.map((d) => (
            <div key={d.id} className="doorbell-card">
              <Bell size={16} /> <span><b>{d.name}</b> is at your door</span>
              <button className="btn-primary" onClick={() => { setDoorbells((x) => x.filter((y) => y.id !== d.id)); showToast(d.name + " was let in."); pushChat({ senderId: "system", senderName: "Doorbell", text: d.name + " was approved and entered your room.", isSystem: true }); }}>Let in</button>
              <button className="btn-secondary" onClick={() => setDoorbells((x) => x.filter((y) => y.id !== d.id))}>Deny</button>
            </div>
          ))}
        </div>
      )}

      {/* Chat log */}
      {chatOpen && (
        <div className={"chat-drawer" + (controlMode === "joystick" ? " with-joy" : "")}>
          <div className="chat-drawer-head">
            <span><MessageCircle size={13} /> Proximity Chat · 1–2 units</span>
            <button onClick={() => setChatOpen(false)} aria-label="Hide chat"><X size={14} /></button>
          </div>
          <div className="chat-drawer-messages">
            {chatLog
              .filter((m) => {
                if (m.isSystem || m.senderId === "me") return true;
                const blocked = save.blockedIds ?? [];
                return !blocked.includes(m.senderId) && !blocked.includes(m.senderName.toLowerCase());
              })
              .slice(-12)
              .map((m) => (
              <div key={m.id} className={"chat-line" + (m.isSystem ? " system" : "")}>
                {!m.isSystem && <b style={{ color: m.senderId === "me" ? "#7dd3fc" : "#fcd34d" }}>{m.senderName}: </b>}
                {m.text}
                {m.senderId === "me" && typeof m.heardByCount === "number" && <span className="heard"> · heard by {m.heardByCount}</span>}
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>
        </div>
      )}

      {/* Joystick */}
      {controlMode === "joystick" && (
        <div
          ref={joyRefEl}
          className={"joystick-zone" + (location.kind === "venue" && playerStagePhase !== "none" ? " stage-locked" : "")}
          data-stage-locked={location.kind === "venue" && playerStagePhase !== "none" ? "true" : "false"}
          aria-disabled={location.kind === "venue" && playerStagePhase !== "none"}
          onPointerDown={onJoyDown}
          onPointerMove={onJoyMove}
          onPointerUp={onJoyUp}
          onPointerCancel={onJoyUp}
        >
          <div className="joystick-knob" style={{ transform: "translate(" + joyKnob.x + "px," + joyKnob.y + "px)" }} />
          {location.kind === "venue" && playerStagePhase !== "none" && <span className="joystick-lock-label">🔒</span>}
        </div>
      )}

      {toast && <div className="toast-banner">{toast}</div>}
      {doorHover && doorTip && (
        <div className="door-tooltip" style={{ left: doorTip.x + 14, top: doorTip.y - 34 }}>
          {location.kind === "private" ? "Exit to Private Rooms" : "Exit to World Map"}
        </div>
      )}

      {/* Social Actions & Floating Emotes Bar */}
      {!modal && !placingItem && !movingFurn && (
        <div className="social-bar" role="toolbar" aria-label="Actions and Emotes">
          <button className={"social-btn" + (playerAction === "dance" ? " active" : "")} onClick={() => triggerAction("dance")} title="Dance">💃 Dance</button>
          <button className={"social-btn" + (playerAction === "wave" ? " active" : "")} onClick={() => triggerAction("wave")} title="Wave">👋 Wave</button>
          <button className={"social-btn" + (playerAction === "hop" ? " active" : "")} onClick={() => triggerAction("hop")} title="Hop">🦘 Hop</button>
          <span className="social-divider" />
          <button className="social-btn emote-btn" onClick={() => triggerEmote("heart")} title="Heart emote" aria-label="Heart emote">❤️</button>
          <button className="social-btn emote-btn" onClick={() => triggerEmote("heartbreak")} title="Heartbreak emote" aria-label="Heartbreak emote">💔</button>
          <button className="social-btn emote-btn" onClick={() => triggerEmote("laugh")} title="Laughing emote" aria-label="Laughing emote">😂</button>
          <button className="social-btn emote-btn" onClick={() => triggerEmote("shocked")} title="Shocked emote" aria-label="Shocked emote">😱</button>
          <button className="social-btn emote-btn" onClick={() => triggerEmote("angry")} title="Angry emote" aria-label="Angry emote">💢</button>
        </div>
      )}

      {/* Bottom HUD */}
      <div className="bottom-hud">
        <div className="bottom-hud-inner">
          <form className="chat-form" onSubmit={sendChat}>
            <button type="button" className="chat-log-toggle" onClick={() => setChatOpen((o) => !o)} aria-label="Toggle chat log"><MessageCircle size={16} /></button>
            <input
              className="chat-input"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Say something to people within 2 units…"
              maxLength={200}
              enterKeyHint="send"
            />
            <button type="submit" className="chat-send-btn" aria-label="Send"><Send size={16} /></button>
          </form>
          <div className="nav-actions">
            <button className={"nav-btn" + (modal === "world" ? " active" : "") + (wtTarget === "map" ? " wt-highlight" : "")} onClick={() => setModal(modal === "world" ? null : "world")}>
              <MapPin size={18} /> Map
            </button>
            <button
              className={"nav-btn" + (modal === "phone" ? " active" : "") + (wtTarget === "phone" ? " wt-highlight" : "")}
              onClick={() => {
                if (modal === "phone") {
                  setModal(null);
                } else {
                  setPhoneApp("home");
                  setModal("phone");
                }
              }}
            >
              <Smartphone size={18} /> Phone
              {unreadDmCount > 0 && <span className="nav-badge">{unreadDmCount}</span>}
            </button>
            <button className={"nav-btn" + (modal === "backpack" ? " active" : "") + (wtTarget === "backpack" ? " wt-highlight" : "")} onClick={() => setModal(modal === "backpack" ? null : "backpack")}>
              <Backpack size={18} /> Backpack
              {backpackCount > 0 && <span className="nav-badge">{backpackCount}</span>}
            </button>
            {isInOwnPrivateRoom && (
              <>
                <button
                  className={"nav-btn" + (callFriendsOn ? " active" : "")}
                  onClick={() => toggleCallFriends()}
                  data-testid="nav-call-friends-btn"
                  title="Invite AI friends to visit, sit on your furniture, and compliment your decor"
                >
                  <Users size={18} /> {callFriendsOn ? "Friends Here" : "Call Friends"}
                </button>
                <button
                  className={"nav-btn" + (modal === "closet" ? " active" : "") + (wtTarget === "closet" ? " wt-highlight" : "")}
                  onClick={() => setModal(modal === "closet" ? null : "closet")}
                  data-testid="nav-closet-btn"
                >
                  <ClosetHangerIcon size={18} /> Closet
                </button>
              </>
            )}
            <button className={"nav-btn" + (modal === "help" ? " active" : "")} onClick={() => setModal(modal === "help" ? null : "help")}>
              <HelpCircle size={18} /> Help
              {doorbells.length > 0 && <span className="nav-badge">{doorbells.length}</span>}
            </button>
          </div>
        </div>
      </div>

      {/* ---------------- Plaques & Milestones ---------------- */}
      {modal === "plaques" && (() => {
        const activeFriends = save.friends.filter((f) => !save.blockedIds.includes(f.id) && !save.blockedIds.includes(f.name.toLowerCase())).length;
        const unlockedIds = new Set(getUnlockedPlaques(save.earnedLikes, activeFriends, save.founderAllPlaques).map((p) => p.id));
        const likesPlaques = PLAQUE_MILESTONES.filter((p) => p.category === "likes");
        const friendPlaques = PLAQUE_MILESTONES.filter((p) => p.category === "friends");
        return (
          <div className="modal-backdrop" onClick={() => setModal(null)}>
            <div className="modal-card plaques-modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-head">
                <h3 style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <Award size={18} color="#fbbf24" /> Plaques &amp; Milestones
                </h3>
                <button className="modal-close" onClick={() => setModal(null)} aria-label="Close"><X size={18} /></button>
              </div>
              <div className="modal-body">
                <div className="plaque-summary-bar">
                  <div className="plaque-stat">
                    <span className="muted small">Spendable Likes</span>
                    <strong>❤️ {save.likes.toLocaleString()}</strong>
                  </div>
                  <div className="plaque-stat">
                    <span className="muted small">Earned Track Likes</span>
                    <strong>🎵 {save.earnedLikes.toLocaleString()}</strong>
                  </div>
                  <div className="plaque-stat">
                    <span className="muted small">Active Friends</span>
                    <strong>👥 {activeFriends.toLocaleString()}</strong>
                  </div>
                </div>
                <p className="muted small" style={{ marginTop: 8, marginBottom: 12 }}>
                  Your 100 starter Likes are spendable only and don't count toward plaques. Earned plaques mount automatically on your Private Room walls.
                </p>

                <h4 className="section-title">Earned Track Likes Plaques</h4>
                <div className="plaque-grid">
                  {likesPlaques.map((pl) => {
                    const unlocked = unlockedIds.has(pl.id);
                    const pct = Math.min(100, Math.round((save.earnedLikes / pl.threshold) * 100));
                    return (
                      <div key={pl.id} className={"plaque-card" + (unlocked ? " unlocked" : "")}>
                        <div className="plaque-swatch-dot" style={{ background: `linear-gradient(135deg, ${pl.secondaryColor}, ${pl.primaryColor})`, borderColor: pl.frameColor }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="plaque-name">
                            {pl.name} {unlocked && <span className="plaque-badge">Unlocked</span>}
                          </div>
                          <div className="muted small">{save.earnedLikes.toLocaleString()} / {pl.threshold.toLocaleString()} earned likes</div>
                          <div className="plaque-bar"><div className="plaque-bar-fill" style={{ width: (unlocked ? 100 : pct) + "%", background: pl.primaryColor }} /></div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <h4 className="section-title" style={{ marginTop: 14 }}>Friends Add Plaques</h4>
                <div className="plaque-grid">
                  {friendPlaques.map((pl) => {
                    const unlocked = unlockedIds.has(pl.id);
                    const pct = Math.min(100, Math.round((activeFriends / pl.threshold) * 100));
                    return (
                      <div key={pl.id} className={"plaque-card" + (unlocked ? " unlocked" : "")}>
                        <div className="plaque-swatch-dot gem" style={{ background: `linear-gradient(135deg, ${pl.secondaryColor}, ${pl.primaryColor})`, borderColor: pl.frameColor }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="plaque-name">
                            {pl.name} {unlocked && <span className="plaque-badge">Unlocked</span>}
                          </div>
                          <div className="muted small">{activeFriends.toLocaleString()} / {pl.threshold.toLocaleString()} friends</div>
                          <div className="plaque-bar"><div className="plaque-bar-fill" style={{ width: (unlocked ? 100 : pct) + "%", background: pl.primaryColor }} /></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ---------------- Backpack ---------------- */}
      {modal === "backpack" && (
        <BackpackModal
          backpack={save.backpack}
          backpackColors={save.backpackColors ?? {}}
          likes={likes}
          inPrivateRoom={location.kind === "private"}
          currentRoomName={currentRoom?.name ?? null}
          placedFurniture={currentRoom?.furniture ?? []}
          onSetItemColor={setBackpackItemColor}
          onPlaceItem={(id, customColor) => {
            setPlacingItem(id);
            setPlacingColor(customColor);
            setSelectedFurn(null);
            setFurnColorOpen(false);
            setGhostRot(0);
            ghost.current = { x: Math.round(player.current.x) + 1, y: Math.round(player.current.y) };
            setModal(null);
          }}
          onSelectPlaced={(instanceId) => {
            setSelectedFurn(instanceId);
            setFurnColorOpen(false);
            setModal(null);
          }}
          onOpenPhoneCatalogue={() => {
            setPhoneApp("chair");
            setModal("phone");
          }}
          onClose={() => setModal(null)}
        />
      )}

      {/* ---------------- Closet (Own Private Room Only) ---------------- */}
      {modal === "closet" && isInOwnPrivateRoom && (
        <Modal
          title="Closet — Customize Your Aura"
          icon={<ClosetHangerIcon size={18} />}
          onClose={() => setModal(null)}
          wide
        >
          <AvatarCustomizerModal
            avatar={save.avatar}
            owned={save.ownedClothing}
            ownedItems={ownedClothingItems}
            onChange={(patch) => setSave((s) => ({ ...s, avatar: { ...s.avatar, ...patch } }))}
            onPickClothing={buyClothing}
            onOpenClothesShop={() => {
              setPhoneApp("shirt");
              setModal("phone");
            }}
            onDone={() => setModal(null)}
            doneLabel="Done"
          />
        </Modal>
      )}

      {/* ---------------- Phone ---------------- */}
      {modal === "phone" && (
        <PhoneFrameModal
          phoneStyle={save.settings.phoneStyle ?? "iphone"}
          onChangeStyle={(phoneStyle) =>
            setSave((s) => ({ ...s, settings: { ...s.settings, phoneStyle } }))
          }
          phoneApp={phoneApp}
          onChangeApp={(app) => {
            if (app !== "text") setActiveDmFriendId(null);
            setPhoneApp(app);
          }}
          likes={likes}
          unreadDms={unreadDmCount}
          onlineFriendsCount={onlineFriendsCount}
          onClose={() => setModal(null)}
          socialLinks={mySocialSettings.socialLinks}
          onSocialApp={handlePhoneSocialApp}
          onManageSocials={() => {
            setSocialFocus(null);
            setPhoneApp("socials");
          }}
        >
          {phoneApp === "feed" && (
            <FeedApp
              playerTracks={save.tracks}
              playerAvatar={save.avatar}
              playerStudioName={save.rooms[0]?.name ?? "My Studio"}
              onVoteTrack={(trackId, dir, isOwn) => {
                if (isOwn) {
                  setSave((s) => ({
                    ...s,
                    likes: dir === "up" ? s.likes + 1 : s.likes,
                    earnedLikes: dir === "up" ? s.earnedLikes + 1 : s.earnedLikes,
                    tracks: s.tracks.map((t) =>
                      t.id === trackId
                        ? { ...t, likes: (t.likes ?? 0) + (dir === "up" ? 1 : 0), downvotes: (t.downvotes ?? 0) + (dir === "down" ? 1 : 0) }
                        : t
                    )
                  }));
                }
                showToast(dir === "up" ? "Upvoted track! +1 Like" : "Downvoted track");
              }}
              onVisitStudio={() => {
                const room = save.rooms[0];
                if (room) {
                  setModal(null);
                  travel({ kind: "private", roomId: room.id });
                  showToast("Entered " + room.name);
                }
              }}
              onVisitVenue={(venueId) => {
                const vObj = VENUES.find((v) => v.id === venueId);
                setModal(null);
                travel({ kind: "venue", venueId });
                if (vObj) showToast("Traveled to " + vObj.name);
              }}
            />
          )}
          {phoneApp === "contacts" && (
            <div className="friends-list-wrap">
              <div className="phone-self-stats-bar">
                <div>
                  <div className="phone-self-name">
                    {save.avatar.displayName} {isFounder && <Crown size={12} color="#fbbf24" />}
                  </div>
                  <div className="muted small">
                    {save.friends.filter((fr) => !save.blockedIds.includes(fr.id)).length} Friends · {getCombinedTrackLikes(save).toLocaleString()} Track Likes
                  </div>
                </div>
                <button
                  type="button"
                  className="friend-act-btn join"
                  onClick={() =>
                    setProfileModal(
                      buildSelfProfile(account, save, currentVenue?.name ?? currentRoom?.name ?? "StudioFeed")
                    )
                  }
                >
                  My Profile
                </button>
              </div>
              <div className="friends-list-header">
                <span className="muted small">
                  {onlineFriendsCount} online · {save.friends.length} friends
                </span>
                {save.blockedIds.length > 0 && (
                  <span className="blocked-count-pill">{save.blockedIds.length} blocked</span>
                )}
              </div>
              {save.friends.length === 0 ? (
                <div className="card-box" style={{ textAlign: "center", padding: 18 }}>
                  <p className="muted small">No contacts in your list right now.</p>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setSave((s) => ({ ...s, friends: FRIENDS, blockedIds: [] }));
                      showToast("Restored contacts list");
                    }}
                  >
                    Restore Contacts
                  </button>
                </div>
              ) : (
                <div className="list">
                  {save.friends.map((f) => {
                    const isBlocked = save.blockedIds.includes(f.id);
                    return (
                      <div key={f.id} className={"friend-row" + (isBlocked ? " blocked" : "")}>
                        <div className="friend-meta">
                          <div className="friend-name-line">
                            <span className={"status-dot" + (f.online && !isBlocked ? " on" : "")} />
                            <button
                              type="button"
                              className="friend-name-link"
                              onClick={() => setProfileModal(buildFriendProfile(f, true))}
                              title={"View " + f.name + "'s profile & stats"}
                            >
                              {f.name}
                            </button>
                            {isBlocked && <span className="friend-blocked-tag">Blocked</span>}
                          </div>
                          <div className="muted small friend-where">
                            {isBlocked ? "Chat & invites muted" : f.where}
                          </div>
                        </div>
                        <div className="friend-actions">
                          <button
                            type="button"
                            className="friend-act-btn profile"
                            title={"View " + f.name + "'s friends & track likes"}
                            onClick={() => setProfileModal(buildFriendProfile(f, true))}
                          >
                            <User size={12} /> Profile
                          </button>
                          {!isBlocked && (
                            <button
                              type="button"
                              className="friend-act-btn message"
                              title={"Message " + f.name}
                              onClick={() => openDmThread(f.id)}
                            >
                              <MessageCircle size={12} /> Msg
                            </button>
                          )}
                          {f.online && !isBlocked && (
                            <button
                              type="button"
                              className="friend-act-btn join"
                              onClick={() => {
                                const v = VENUES.find((vv) => vv.name === f.where);
                                if (v) travel({ kind: "venue", venueId: v.id });
                              }}
                            >
                              Join
                            </button>
                          )}
                          <button
                            type="button"
                            className={"friend-act-btn " + (isBlocked ? "unblock" : "block")}
                            title={isBlocked ? "Unblock " + f.name : "Block " + f.name}
                            onClick={() => {
                              setSave((s) => {
                                const nextBlocked = isBlocked
                                  ? s.blockedIds.filter((id) => id !== f.id && id !== f.name.toLowerCase())
                                  : Array.from(new Set([...s.blockedIds, f.id, f.name.toLowerCase()]));
                                return { ...s, blockedIds: nextBlocked };
                              });
                              showToast(isBlocked ? "Unblocked " + f.name : "Blocked " + f.name);
                            }}
                          >
                            {isBlocked ? <><ShieldCheck size={12} /> Unblock</> : <><Ban size={12} /> Block</>}
                          </button>
                          <button
                            type="button"
                            className="friend-act-btn delete"
                            aria-label={"Delete " + f.name}
                            title={"Remove " + f.name + " from contacts"}
                            onClick={() => {
                              setSave((s) => ({
                                ...s,
                                friends: s.friends.filter((x) => x.id !== f.id),
                                blockedIds: s.blockedIds.filter((id) => id !== f.id && id !== f.name.toLowerCase())
                              }));
                              deleteDmThread(f.id);
                              showToast("Removed " + f.name + " from contacts");
                            }}
                          >
                            <UserX size={12} /> Delete
                          </button>
                        </div>
                        {!isBlocked && (
                          <SocialFollowList
                            compact
                            profile={buildFriendProfile(f, true)}
                            follows={socialFollows}
                            onFollow={handleSocialFollow}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {phoneApp === "text" && (
            <MessengerApp
              phoneStyle={save.settings.phoneStyle ?? "iphone"}
              friends={save.friends}
              blockedIds={save.blockedIds}
              threads={dmState.threads}
              unread={dmState.unread}
              activeFriendId={activeDmFriendId}
              onOpenThread={openDmThread}
              onCloseThread={() => setActiveDmFriendId(null)}
              onSend={sendDm}
              onDeleteThread={deleteDmThread}
            />
          )}

          {phoneApp === "chair" && (
            <FurnitureStoreApp
              phoneStyle={save.settings.phoneStyle ?? "iphone"}
              likes={likes}
              backpack={save.backpack}
              placedCounts={placedFurnitureCounts}
              onBuy={buyFurniture}
              roomStyle={catalogueRoomStyle}
              ownedDesigns={save.ownedRoomDesigns ?? []}
              onApplyDesign={applyRoomDesign}
              onClose={() => setPhoneApp("home")}
              startPage={catalogueStart}
              pageNonce={catalogueNonce}
            />
          )}

          {phoneApp === "shirt" && (
            <ClothesCatalogueApp
              likes={likes}
              ownedItems={ownedClothingItems}
              gender={save.avatar.gender}
              inOwnPrivateRoom={isInOwnPrivateRoom}
              onBuyItem={buyClothingItem}
              onOpenCloset={isInOwnPrivateRoom ? () => setModal("closet") : undefined}
            />
          )}

          {phoneApp === "socials" && (
            <SocialLinksApp
              settings={mySocialSettings}
              focusPlatform={socialFocus}
              onSave={saveSocialSettings}
              onToast={showToast}
            />
          )}

          {phoneApp === "music" && (
            <div>
              <div className="row-between">
                <h4 className="section-title">Music Catalog</h4>
                {location.kind === "private" && <button className="btn-secondary" onClick={() => setModal("studio")}><Monitor size={14} /> Studio PC</button>}
              </div>
              {save.tracks.length === 0 && (
                <p className="muted">No tracks yet. Go to a Private Room, use the Studio PC desk, and create a 30-second beat.</p>
              )}
              <div className="list">
                {save.tracks.map((t) => (
                  <div key={t.id} className="list-row track-row">
                    <div style={{ minWidth: 0 }}>
                      <b>{t.title}</b>
                      <div className="muted small">{MUSIC_PACKS.find((p) => p.id === t.packId)?.name} · {t.bpm} BPM · {t.durationSec}s · ❤️ {(t.likes ?? 0).toLocaleString()}</div>
                    </div>
                    <div className="row-gap">
                      <button className="btn-primary" onClick={() => playLive(t)}><Play size={14} /> Play Live</button>
                      <button className="btn-secondary" aria-label="Delete" onClick={() => setSave((s) => ({ ...s, tracks: s.tracks.filter((x) => x.id !== t.id) }))}><Trash2 size={14} /></button>
                    </div>
                  </div>
                ))}
              </div>
              <p className="muted small">“Play Live” performs the track on this {location.kind === "venue" ? "venue's stage" : "room's stereo"} with a 30s countdown and live voting.</p>
            </div>
          )}
        </PhoneFrameModal>
      )}

      {/* ---------------- World ---------------- */}
      {modal === "world" && (
        <div
          className="modal-backdrop sfn-backdrop"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
        >
          <GlobalWorldMap
            currentVenueId={location.kind === "venue" ? location.venueId : null}
            currentRoomId={location.kind === "private" ? location.roomId : null}
            onTravel={(venueId) => travel({ kind: "venue", venueId })}
            onCopyVenueLink={(venueId) => {
              const vObj = VENUES.find((v) => v.id === venueId);
              copyInviteLink({ kind: "venue", venueId, label: vObj?.name ?? venueId });
            }}
            onClose={() => setModal(null)}
            initialTab={worldTab === "rooms" ? "studios" : "public"}
            studiosCount={save.rooms.length + "/" + save.roomSlots + " studio slots"}
            auras={navAuras}
            onOpenProfile={(key) => {
              const entry = navAuras.find((a) => a.key === key);
              if (entry) setProfileModal(entry.profile);
            }}
            studios={
            <div>
              <div className="list">
                {save.rooms.map((r) => {
                  const shape = ROOM_SHAPES.find((s) => s.id === r.shape)!;
                  const here = location.kind === "private" && location.roomId === r.id;
                  const editing = editingRoom === r.id;
                  return (
                    <div key={r.id} className="card-box">
                      <div className="row-between">
                        <div>
                          <div className="card-title">{r.name}</div>
                          <div className="muted small">{shape.name} · {shape.dimensionsLabel} · {ROOM_ACCESS_LABELS[r.access.mode].label} · cap {r.access.capacityLimit} · {r.furniture.length} items</div>
                        </div>
                        <div className="row-gap">
                          <button className="btn-secondary" onClick={() => copyInviteLink({ kind: "studio", studioId: r.id, label: r.name })} title="Copy studio invite link"><Link2 size={13} /> Invite</button>
                          <button className="btn-primary" disabled={here} onClick={() => travel({ kind: "private", roomId: r.id })}>{here ? "Here" : "Enter"}</button>
                          <button className="btn-secondary" onClick={() => setEditingRoom(editing ? null : r.id)}>{editing ? "Close" : "Manage"}</button>
                        </div>
                      </div>
                      {editing && (
                        <div className="room-edit">
                          <label className="field-label">Room name</label>
                          <input className="field-input" value={r.name} maxLength={28} onChange={(e) => updateRoom(r.id, (x) => ({ ...x, name: e.target.value }))} />
                          <label className="field-label">Owner access control</label>
                          <div className="chip-row">
                            {ACCESS_MODES.map((m) => (
                              <button key={m} className={"chip" + (r.access.mode === m ? " active" : "")} onClick={() => updateRoom(r.id, (x) => ({ ...x, access: { ...x.access, mode: m } }))}>
                                {m === "open" ? <DoorOpen size={13} /> : <Lock size={13} />} {ROOM_ACCESS_LABELS[m].label}
                              </button>
                            ))}
                          </div>
                          <p className="muted small">{ROOM_ACCESS_LABELS[r.access.mode].description}</p>
                          {r.access.mode === "passcode" && (
                            <>
                              <label className="field-label">Passcode</label>
                              <input className="field-input" value={r.access.passcode} maxLength={12} placeholder="e.g. 4242" onChange={(e) => updateRoom(r.id, (x) => ({ ...x, access: { ...x.access, passcode: e.target.value } }))} />
                            </>
                          )}
                          {r.access.mode === "vip" && (
                            <>
                              <label className="field-label">VIP Guest List (comma separated names)</label>
                              <input
                                className="field-input"
                                defaultValue={r.access.vipGuestList.join(", ")}
                                onBlur={(e) => updateRoom(r.id, (x) => ({ ...x, access: { ...x.access, vipGuestList: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) } }))}
                              />
                            </>
                          )}
                          <label className="field-label">Capacity Limit: {r.access.capacityLimit}</label>
                          <input type="range" min={2} max={40} value={r.access.capacityLimit} onChange={(e) => updateRoom(r.id, (x) => ({ ...x, access: { ...x.access, capacityLimit: Number(e.target.value) } }))} />

                          <label className="field-label">Test guest entry</label>
                          {guestPreview?.roomId === r.id ? (
                            <div className="guest-test">
                              <input className="field-input" placeholder="Guest name" value={guestPreview.name} onChange={(e) => setGuestPreview({ ...guestPreview, name: e.target.value })} />
                              {r.access.mode === "passcode" && <input className="field-input" placeholder="Passcode" value={guestPreview.passcode} onChange={(e) => setGuestPreview({ ...guestPreview, passcode: e.target.value })} />}
                              {r.access.mode === "friends" && (
                                <label className="small"><input type="checkbox" checked={guestPreview.asFriend} onChange={(e) => setGuestPreview({ ...guestPreview, asFriend: e.target.checked })} /> Guest is a friend</label>
                              )}
                              <button className="btn-primary" onClick={() => tryGuestEntry(r)}>Try to enter</button>
                            </div>
                          ) : (
                            <button className="btn-secondary" onClick={() => setGuestPreview({ roomId: r.id, passcode: "", asFriend: false, name: "Leo" })}>Simulate a visitor</button>
                          )}
                          <div className="row-gap" style={{ marginTop: 10 }}>
                            <button className="btn-danger" onClick={() => deleteRoom(r.id)}><Trash2 size={14} /> Delete room</button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="card-box penthouse-unlock-card" style={{ marginTop: 12 }}>
                <div className="row-between">
                  <div>
                    <div className="card-title">Penthouse Suite · 12 × 12 Panoramic</div>
                    <div className="muted small">
                      {save.penthouseUnlocked || isFounder
                        ? "Unlocked! Panoramic floor-to-ceiling skyline windows & luxury extra floor space."
                        : `Luxury 12 × 12 skyline loft with panoramic windows & extra floor space.`}
                    </div>
                  </div>
                  <button className="btn-primary" onClick={unlockPenthouseSuite} data-testid="unlock-penthouse-btn">
                    {save.penthouseUnlocked || isFounder ? (
                      <>Enter Penthouse</>
                    ) : (
                      <>Unlock · <Heart size={13} /> {PENTHOUSE_UNLOCK_COST} Likes</>
                    )}
                  </button>
                </div>
              </div>

              <h4 className="section-title" style={{ marginTop: 14 }}>Visit a Friend's Private Room</h4>
              <div className="list" style={{ marginBottom: 14 }}>
                {FRIEND_SHOWCASE_ROOMS.map((fr) => {
                  const here = location.kind === "private" && location.roomId === fr.id;
                  return (
                    <div key={fr.id} className="card-box">
                      <div className="row-between">
                        <div>
                          <div className="card-title">{fr.name}</div>
                          <div className="muted small">Owned by {fr.ownerName} · Visitors cannot rearrange furniture</div>
                        </div>
                        <button className="btn-secondary" disabled={here} onClick={() => travel({ kind: "private", roomId: fr.id })}>
                          {here ? "Here" : "Visit"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <h4 className="section-title">Create a Private Room ({save.rooms.length}/{save.roomSlots} slots used)</h4>
              {save.rooms.length >= save.roomSlots ? (
                <div className="info-box">
                  You've reached your limit of {save.roomSlots} rooms.
                  <button className="btn-primary" style={{ marginLeft: 8 }} onClick={buyRoomSlot}><Plus size={14} /> Buy extra slot · <Heart size={13} /> {EXTRA_ROOM_SLOT_COST}</button>
                </div>
              ) : (
                <div className="card-box">
                  <input className="field-input" placeholder="Room name" value={newRoomName} maxLength={28} onChange={(e) => setNewRoomName(e.target.value)} />
                  <div className="grid-3">
                    {ROOM_SHAPES.map((s) => (
                      <button key={s.id} className={"card-box shape-card" + (newRoomShape === s.id ? " selected" : "")} onClick={() => setNewRoomShape(s.id)}>
                        <ShapePreview shape={s.id} />
                        <div className="card-title">{s.name}</div>
                        <div className="muted small">{s.dimensionsLabel}</div>
                      </button>
                    ))}
                  </div>
                  <button className="btn-primary" onClick={createRoom}><Plus size={14} /> Create room</button>
                </div>
              )}
            </div>
                      }
          />
        </div>
      )}

      {/* ---------------- Help ---------------- */}
      {modal === "help" && (
        <Modal
          title="Help"
          icon={<HelpCircle size={18} />}
          onClose={() => setModal(null)}
          tabs={
            <div className="tabs-row">
              <button className={"tab-btn" + (helpTab === "news" ? " active" : "")} onClick={() => setHelpTab("news")}>Announcements</button>
              <button className={"tab-btn" + (helpTab === "report" ? " active" : "")} onClick={() => setHelpTab("report")}>Report Issue</button>
            </div>
          }
        >
          {helpTab === "news" && (
            <>
              <button
                className="btn-primary"
                data-testid="replay-walkthrough"
                style={{ marginBottom: 10 }}
                onClick={() => {
                  setModal(null);
                  if (!isInOwnPrivateRoom && save.rooms[0]) travel({ kind: "private", roomId: save.rooms[0].id }, false);
                  setWalkthroughOpen(true);
                }}
              >
                Replay Walkthrough
              </button>
              <div className="info-box small">
                <b>Controls:</b> Tap/click the floor to walk (Tap-to-Move) or switch to the Virtual Joystick. Desktop: WASD / Arrow keys. Chat only reaches people within 1–2 units. In private rooms, tap furniture to rotate, move or store it, and tap the Studio PC desk to make music.
              </div>
              <div className="list">
                {ANNOUNCEMENTS.map((a) => (
                  <div key={a.id} className="card-box">
                    <div className="row-between"><b>{a.title}</b><span className="tag">{a.tag}</span></div>
                    <div className="muted small">{a.date}</div>
                    <p className="small">{a.body}</p>
                  </div>
                ))}
              </div>
            </>
          )}
          {helpTab === "report" && (
            <form onSubmit={submitReport} className="stack">
              <label className="field-label">Category</label>
              <select className="field-select" value={reportCategory} onChange={(e) => setReportCategory(e.target.value)}>
                {["Bug", "Player conduct", "Audio problem", "Suggestion", "Other"].map((c) => <option key={c}>{c}</option>)}
              </select>
              <label className="field-label">Describe the issue</label>
              <textarea className="field-textarea" rows={4} value={reportText} maxLength={500} onChange={(e) => setReportText(e.target.value)} placeholder="What happened?" />
              <button className="btn-primary" type="submit">Submit report</button>
              {save.reports.length > 0 && (
                <>
                  <h4 className="section-title">Your reports</h4>
                  <div className="list">
                    {save.reports.map((r) => (
                      <div key={r.id} className="list-row"><span><b>{r.category}</b> · {r.text}</span><span className="muted small">{new Date(r.at).toLocaleDateString()}</span></div>
                    ))}
                  </div>
                </>
              )}
            </form>
          )}
        </Modal>
      )}

      {/* ---------------- Settings ---------------- */}
      {modal === "settings" && (
        <Modal title="Settings" icon={<Settings size={18} />} onClose={() => setModal(null)}>
          <div className="stack">
            <label className="field-label">UI Theme</label>
            <div className="chip-row">
              <button className={"chip" + (uiTheme === "light" ? " active" : "")} onClick={() => setSave((s) => ({ ...s, settings: { ...s.settings, uiTheme: "light" } }))}>☀️ Light</button>
              <button className={"chip" + (uiTheme === "dark" ? " active" : "")} onClick={() => setSave((s) => ({ ...s, settings: { ...s.settings, uiTheme: "dark" } }))}>🌙 Dark</button>
            </div>
            <label className="field-label">Movement control</label>
            <div className="chip-row">
              <button className={"chip" + (controlMode === "tap" ? " active" : "")} onClick={() => setSave((s) => ({ ...s, settings: { ...s.settings, controlMode: "tap" } }))}>👆 Tap-to-Move</button>
              <button className={"chip" + (controlMode === "joystick" ? " active" : "")} onClick={() => setSave((s) => ({ ...s, settings: { ...s.settings, controlMode: "joystick" } }))}>🕹️ Virtual Joystick</button>
            </div>
            <label className="toggle-row"><input type="checkbox" checked={save.settings.showProximity} onChange={(e) => setSave((s) => ({ ...s, settings: { ...s.settings, showProximity: e.target.checked } }))} /> Show 2-unit proximity circle</label>
            <label className="toggle-row"><input type="checkbox" checked={save.settings.muted} onChange={(e) => setSave((s) => ({ ...s, settings: { ...s.settings, muted: e.target.checked } }))} /> Mute audio</label>
            <div className="settings-account-card">
              <div className="row-between">
                <div>
                  <div className="card-title" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    {save.avatar.displayName}
                    {isFounder && <span className="founder-badge"><Crown size={11} /> FOUNDER</span>}
                  </div>
                  <div className="muted small">{account.email} · {account.provider.toUpperCase()}</div>
                </div>
                <button className="btn-secondary" onClick={onSignOut}>
                  <LogOut size={14} /> Sign Out
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {walkthroughOpen && !characterSetupOpen && (
        <RoomWalkthroughOverlay
          onStepTarget={setWtTarget}
          onFinish={(skipped) => {
            setWalkthroughOpen(false);
            setWtTarget(null);
            setWalkthroughCompleted(true);
            persistAccountSave(account.email, saveRef.current, { walkthroughCompleted: true });
            showToast(skipped ? "Walkthrough skipped — replay it anytime from Help." : "You're all set — have fun in your studio!");
          }}
        />
      )}

      {/* ---------------- First-Time Character Creator ---------------- */}
      {characterSetupOpen && (
        <div className="modal-backdrop">
          <div className="modal wide character-setup-modal" role="dialog" aria-modal="true" aria-label="Create Your Aura">
            <div className="modal-head">
              <div className="modal-title">
                {isFounder ? <Crown size={18} color="#fbbf24" /> : <User size={18} color="#38bdf8" />}
                <span>{isFounder ? "Welcome Founder — Create Your Aura" : "Create Your Aura"}</span>
              </div>
              <button
                className="btn-primary"
                onClick={() => {
                  setCharacterSetupOpen(false);
                  if (save.rooms[0]) travel({ kind: "private", roomId: save.rooms[0].id }, false);
                  setModal(null);
                  if (!walkthroughCompleted) setWalkthroughOpen(true);
                  showToast(isFounder ? "Founder perks active: 1,000,000 Likes & all 12 plaques unlocked!" : "Welcome to StudioFeed, " + save.avatar.displayName + "!");
                }}
              >
                Enter StudioFeed
              </button>
            </div>
            <div className="modal-body">
              {isFounder && (
                <div className="founder-welcome-banner">
                  <Crown size={15} color="#fbbf24" />
                  <span>
                    <strong>Founder Account Active:</strong> 1,000,000 Likes, all 12 Wall Plaques unlocked, and exclusive public-venue furniture editing enabled.
                  </span>
                </div>
              )}
              <AvatarCustomizerModal
                avatar={save.avatar}
                owned={save.ownedClothing}
                ownedItems={ownedClothingItems}
                onChange={(patch) => setSave((s) => ({ ...s, avatar: { ...s.avatar, ...patch } }))}
                onPickClothing={(id) => buyClothing(id)}
                onDone={() => {
                  setCharacterSetupOpen(false);
                  if (saveRef.current.rooms.length > 0) {
                    const home = defaultStartLocation(saveRef.current, account.email);
                    if (home.kind === "private") travel(home, false);
                  }
                  setModal(null);
                  if (!walkthroughCompleted) setWalkthroughOpen(true);
                  showToast(
                    isFounder
                      ? "Founder perks active: 1,000,000 Likes & all 12 plaques unlocked!"
                      : "Welcome to StudioFeed, " + save.avatar.displayName + "!"
                  );
                }}
                doneLabel="Enter StudioFeed"
              />
            </div>
          </div>
        </div>
      )}

      {/* ---------------- Public Player Profile Card ---------------- */}
      {profileModal && (
        <PlayerProfileModal
          profile={profileModal}
          socialFollows={socialFollows}
          onSocialFollow={handleSocialFollow}
          onManageSocials={
            profileModal.isSelf
              ? () => {
                  setProfileModal(null);
                  openSocialManager(null);
                }
              : undefined
          }
          isMuted={Boolean((save.mutedIds ?? []).includes(profileModal.id) || (save.mutedIds ?? []).includes(profileModal.displayName.toLowerCase()))}
          isBlocked={Boolean(save.blockedIds.includes(profileModal.id) || save.blockedIds.includes(profileModal.displayName.toLowerCase()))}
          onToggleMute={(prof) => {
            const key = prof.displayName.toLowerCase();
            setSave((s) => {
              const cur = s.mutedIds ?? [];
              const has = cur.includes(prof.id) || cur.includes(key);
              const next = has ? cur.filter((x) => x !== prof.id && x !== key) : [...cur, key];
              showToast(has ? "Unmuted " + prof.displayName : "Muted " + prof.displayName + " (proximity chat hidden)");
              return { ...s, mutedIds: next };
            });
          }}
          onToggleBlock={(prof) => {
            const key = prof.displayName.toLowerCase();
            setSave((s) => {
              const has = s.blockedIds.includes(prof.id) || s.blockedIds.includes(key);
              const next = has ? s.blockedIds.filter((x) => x !== prof.id && x !== key) : [...s.blockedIds, key];
              showToast(has ? "Unblocked " + prof.displayName : "Blocked " + prof.displayName);
              return { ...s, blockedIds: next };
            });
          }}
          onReport={(prof, reason, details) => {
            setSave((s) => ({
              ...s,
              reports: [
                ...s.reports,
                {
                  id: uid("rep"),
                  category: reason,
                  text: `Reported ${prof.displayName}${details ? ": " + details : ""}`,
                  at: Date.now()
                }
              ]
            }));
            showToast("Report submitted for " + prof.displayName + " (" + reason + ").");
          }}
          viewerIsFounder={isFounder}
          inPublicVenue={location.kind === "venue"}
          isVenueMuted={
            location.kind === "venue" &&
            Boolean(
              (venueMutedIds[location.venueId] ?? []).includes(profileModal.id) ||
              (venueMutedIds[location.venueId] ?? []).includes(profileModal.displayName.toLowerCase())
            )
          }
          onFounderVenueMute={
            isFounder && location.kind === "venue"
              ? (prof) => {
                  const vid = location.venueId;
                  const key = prof.displayName.toLowerCase();
                  setVenueMutedIds((prev) => {
                    const cur = prev[vid] ?? [];
                    const has = cur.includes(prof.id) || cur.includes(key);
                    const next = has ? cur.filter((x) => x !== prof.id && x !== key) : [...cur, key];
                    showToast(has ? "Unmuted " + prof.displayName + " in venue." : "Venue-muted " + prof.displayName + " (Founder).");
                    return { ...prev, [vid]: next };
                  });
                }
              : undefined
          }
          onFounderRemoveFromVenue={
            isFounder && location.kind === "venue"
              ? (prof) => {
                  const key = prof.displayName.toLowerCase();
                  npcs.current = npcs.current.filter((n) => n.id !== prof.id && n.avatar.displayName.toLowerCase() !== key);
                  pushChat({
                    senderId: "system",
                    senderName: "Founder Moderation",
                    text: prof.displayName + " was removed from the venue by Founder.",
                    isSystem: true
                  });
                  showToast("Removed " + prof.displayName + " from venue.");
                  setProfileModal(null);
                }
              : undefined
          }
          onClose={() => setProfileModal(null)}
          inOwnPrivateRoom={isInOwnPrivateRoom}
          onEditAvatar={
            profileModal.isSelf && isInOwnPrivateRoom
              ? () => {
                  setProfileModal(null);
                  setModal("closet");
                }
              : undefined
          }
          onGoToOwnRoom={
            profileModal.isSelf && !isInOwnPrivateRoom && save.rooms[0]
              ? () => {
                  setProfileModal(null);
                  travel({ kind: "private", roomId: save.rooms[0].id });
                  showToast("Entered your room — tap Closet next to Backpack to change outfits!");
                }
              : undefined
          }
          onMessage={
            !profileModal.isSelf && profileModal.isFriend
              ? () => {
                  const friend = save.friends.find(
                    (f) => f.id === profileModal.id || f.name.toLowerCase() === profileModal.displayName.toLowerCase()
                  );
                  setProfileModal(null);
                  if (friend) openDmThread(friend.id);
                }
              : undefined
          }
          onAddFriend={
            !profileModal.isSelf && !profileModal.isFriend
              ? () => {
                  const newFriend: Friend = {
                    id: profileModal.displayName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
                    name: profileModal.displayName,
                    online: true,
                    where: profileModal.where
                  };
                  setSave((s) =>
                    s.friends.some((f) => f.name.toLowerCase() === newFriend.name.toLowerCase())
                      ? s
                      : { ...s, friends: [newFriend, ...s.friends] }
                  );
                  setProfileModal((p) => (p ? { ...p, isFriend: true, friendsCount: p.friendsCount + 1 } : null));
                  showToast("Added " + profileModal.displayName + " to Friends!");
                }
              : undefined
          }
        />
      )}

      {/* ---------------- Studio PC ---------------- */}
      {modal === "studio" && (
        <Modal title="Studio PC · Music Creator" icon={<Monitor size={18} />} onClose={closeStudio} studioDock>
          <div className="studio-pc-aura" data-testid="studio-pc-aura">
            <AvatarPreview avatar={save.avatar} facing="S" className="studio-pc-aura-canvas" studioPc />
            <div className="studio-pc-aura-copy">
              <strong><Headphones size={13} /> Studio headphones on</strong>
              <span>{save.avatar.displayName} is at the Studio PC creating music. Headphones come off automatically when you close the Studio PC.</span>
            </div>
          </div>
          <div className="chip-row">
            {MUSIC_PACKS.map((p) => (
              <button key={p.id} className={"chip" + (studioPack === p.id ? " active" : "")} style={studioPack === p.id ? { borderColor: p.accentColor } : undefined} onClick={() => selectPack(p.id)}>
                <span className="venue-badge-dot" style={{ background: p.accentColor }} /> {p.name}
              </button>
            ))}
          </div>
          <p className="muted small">{pack.description}</p>
          <div className="seq-grid">
            {pack.lanes.map((lane, li) => (
              <div className="seq-row" key={lane.id}>
                <div className="seq-label" style={{ color: lane.color }}>{lane.label}</div>
                <div className="seq-steps">
                  {studioPattern[li].map((on, si) => (
                    <button
                      key={si}
                      aria-label={lane.label + " step " + (si + 1)}
                      className={"seq-step" + (on ? " on" : "") + (si % 4 === 0 ? " beat-mark" : "") + (studioPlaying && studioStep === si ? " current" : "")}
                      style={on ? { background: lane.color, borderColor: lane.color } : undefined}
                      onClick={() => setStudioPattern((pat) => pat.map((row, ri) => (ri === li ? row.map((v, vi) => (vi === si ? !v : v)) : row)))}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="studio-controls">
            <label className="field-label">Tempo: {studioBpm} BPM
              <input type="range" min={pack.minBpm} max={pack.maxBpm} value={studioBpm} onChange={(e) => setStudioBpm(Number(e.target.value))} />
            </label>
            <label className="field-label">Length: {studioDuration}s (max {TRACK_MAX_SECONDS}s)
              <input type="range" min={5} max={TRACK_MAX_SECONDS} value={studioDuration} onChange={(e) => setStudioDuration(Math.min(TRACK_MAX_SECONDS, Number(e.target.value)))} />
            </label>
            <label className="field-label">Track title
              <input className="field-input" value={studioTitle} maxLength={40} placeholder={pack.shortName + " Jam"} onChange={(e) => setStudioTitle(e.target.value)} />
            </label>
          </div>
          <div className="row-gap wrap" style={{ marginTop: 12 }}>
            <button className="btn-secondary" onClick={previewStudio}>{studioPlaying ? <><StopIcon size={14} /> Stop</> : <><Play size={14} /> Preview</>}</button>
            <button className="btn-secondary" onClick={() => setStudioPattern(clonePattern(pack.presetPattern))}>Load preset</button>
            <button className="btn-secondary" onClick={() => setStudioPattern(emptyPattern())}>Clear</button>
            <button className="btn-primary" onClick={() => saveTrack()}><Save size={14} /> Save to Phone</button>
            <button
              className="btn-primary"
              onClick={() => {
                const t = saveTrack();
                if (!t) return;
                if (studioPlaying) {
                  musicEngine.stop();
                  setStudioPlaying(false);
                }
                playLive(t);
              }}
            >
              <Radio size={14} /> Save & Play Live here
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- sub components
function ColorPickerRow({
  label,
  value,
  swatches,
  onChange
}: {
  label: string;
  value: string;
  swatches: { id: string; label: string; hex: string }[];
  onChange: (hex: string) => void;
}) {
  const norm = (value || "#334e68").toLowerCase();
  return (
    <div className="color-row">
      {swatches.map((s) => (
        <button
          key={s.id}
          type="button"
          aria-label={label + " " + s.label}
          title={s.label}
          className={"color-dot" + (norm === s.hex.toLowerCase() ? " active" : "")}
          style={{ background: s.hex }}
          onClick={() => onChange(s.hex)}
        />
      ))}
      <label className="color-picker-wrap" title={"Custom " + label.toLowerCase()}>
        <input
          type="color"
          aria-label={"Custom " + label.toLowerCase()}
          value={norm.startsWith("#") && norm.length === 7 ? norm : "#334e68"}
          onChange={(e) => onChange(e.target.value)}
        />
        <span className="color-picker-swatch" style={{ background: value }}>+</span>
      </label>
    </div>
  );
}

function AvatarCustomizer({
  avatar,
  owned,
  onChange,
  onPickClothing
}: {
  avatar: AvatarConfig;
  owned: string[];
  onChange: (p: Partial<AvatarConfig>) => void;
  onPickClothing: (id: string) => void;
}) {
  const [facingIdx, setFacingIdx] = useState(0);
  const [tab, setTab] = useState<"outfit" | "accessories" | "appearance" | "presets">("outfit");
  const facings: Direction8[] = ["S", "SW", "W", "NW", "N", "NE", "E", "SE"];
  const facing = facings[facingIdx];
  const resolved = resolveAvatarOutfit(avatar);

  return (
    <div className="avatar-customizer">
      <div className="avatar-preview-wrap">
        <AvatarPreview3D avatar={avatar} facing={facing} />
        <div className="avatar-preview-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setFacingIdx((i) => (i === 4 ? 0 : 4))}
          >
            {facingIdx === 4 ? "Front" : "Back"}
          </button>
          <button type="button" className="btn-secondary" onClick={() => setFacingIdx((i) => (i + 1) % 8)}>
            <RotateCw size={14} /> Turn
          </button>
        </div>
      </div>

      <div className="stack">
        <div className="cust-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "outfit"} className={"cust-tab" + (tab === "outfit" ? " active" : "")} onClick={() => setTab("outfit")}>
            Outfit &amp; Colors
          </button>
          <button type="button" role="tab" aria-selected={tab === "accessories"} className={"cust-tab" + (tab === "accessories" ? " active" : "")} onClick={() => setTab("accessories")}>
            Accessories
          </button>
          <button type="button" role="tab" aria-selected={tab === "appearance"} className={"cust-tab" + (tab === "appearance" ? " active" : "")} onClick={() => setTab("appearance")}>
            Hair &amp; Body
          </button>
          <button type="button" role="tab" aria-selected={tab === "presets"} className={"cust-tab" + (tab === "presets" ? " active" : "")} onClick={() => setTab("presets")}>
            Presets
          </button>
        </div>

        {tab === "outfit" && (
          <div className="stack">
            <div className="cust-section">
              <div className="row-between">
                <label className="field-label">Top</label>
                <span className="muted small">{TOP_CATALOG.find((t) => t.id === resolved.topStyle)?.name}</span>
              </div>
              <div className="chip-row">
                {TOP_CATALOG.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={"chip" + (resolved.topStyle === t.id ? " active" : "")}
                    onClick={() => onChange({ topStyle: t.id, topColor: avatar.topColor ?? resolved.topColor })}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
              <label className="field-label">Top Color</label>
              <ColorPickerRow
                label="Top color"
                value={resolved.topColor}
                swatches={CLOTHING_COLOR_SWATCHES}
                onChange={(hex) => onChange({ topColor: hex })}
              />
            </div>

            <div className="cust-section">
              <div className="row-between">
                <label className="field-label">Bottoms</label>
                <span className="muted small">{BOTTOM_CATALOG.find((b) => b.id === resolved.bottomStyle)?.name}</span>
              </div>
              <div className="chip-row">
                {BOTTOM_CATALOG.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={"chip" + (resolved.bottomStyle === b.id ? " active" : "")}
                    onClick={() => onChange({ bottomStyle: b.id, bottomColor: avatar.bottomColor ?? resolved.bottomColor })}
                  >
                    {b.name}
                  </button>
                ))}
              </div>
              <label className="field-label">Bottoms Color</label>
              <ColorPickerRow
                label="Bottoms color"
                value={resolved.bottomColor}
                swatches={CLOTHING_COLOR_SWATCHES}
                onChange={(hex) => onChange({ bottomColor: hex })}
              />
            </div>

            <div className="cust-section">
              <div className="row-between">
                <label className="field-label">Shoes</label>
                <span className="muted small">{SHOE_CATALOG.find((s) => s.id === resolved.shoeStyle)?.name}</span>
              </div>
              <div className="chip-row">
                {SHOE_CATALOG.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={"chip" + (resolved.shoeStyle === s.id ? " active" : "")}
                    onClick={() => onChange({ shoeStyle: s.id, shoeColor: avatar.shoeColor ?? resolved.shoeColor })}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
              <label className="field-label">Shoes Color</label>
              <ColorPickerRow
                label="Shoes color"
                value={resolved.shoeColor}
                swatches={CLOTHING_COLOR_SWATCHES}
                onChange={(hex) => onChange({ shoeColor: hex })}
              />
            </div>
          </div>
        )}

        {tab === "accessories" && (
          <div className="stack">
            <div className="cust-section">
              <div className="row-between">
                <label className="field-label">Jewelry</label>
                <span className="muted small">{JEWELRY_CATALOG.find((j) => j.id === (avatar.jewelry ?? "none"))?.label}</span>
              </div>
              <div className="chip-row">
                {JEWELRY_CATALOG.map((j) => (
                  <button
                    key={j.id}
                    type="button"
                    className={"chip" + ((avatar.jewelry ?? "none") === j.id ? " active" : "")}
                    onClick={() => onChange({ jewelry: j.id })}
                  >
                    {j.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="cust-section">
              <div className="row-between">
                <label className="field-label">Glasses</label>
                <span className="muted small">{GLASSES_CATALOG.find((g) => g.id === (avatar.glasses ?? "none"))?.label}</span>
              </div>
              <div className="chip-row">
                {GLASSES_CATALOG.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    className={"chip" + ((avatar.glasses ?? "none") === g.id ? " active" : "")}
                    onClick={() => onChange({ glasses: g.id })}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="cust-section">
              <div className="row-between">
                <label className="field-label">Hats &amp; Headwear</label>
                <span className="muted small">{HAT_CATALOG.find((h) => h.id === (avatar.hat ?? "none"))?.label}</span>
              </div>
              <div className="chip-row">
                {HAT_CATALOG.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    className={"chip" + ((avatar.hat ?? "none") === h.id ? " active" : "")}
                    onClick={() => onChange({ hat: h.id })}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === "appearance" && (
          <div className="stack">
            <label className="field-label">Aura Name</label>
            <AvatarNameInput value={avatar.displayName} onCommit={(n) => onChange({ displayName: n })} />

            <label className="field-label">Presentation</label>
            <div className="chip-row">
              <button type="button" className={"chip" + (avatar.gender === "male" ? " active" : "")} onClick={() => onChange({ gender: "male" })}>Male</button>
              <button type="button" className={"chip" + (avatar.gender === "female" ? " active" : "")} onClick={() => onChange({ gender: "female" })}>Female</button>
            </div>

            <label className="field-label">Body size</label>
            <div className="chip-row">
              {BODY_SIZES.map((b) => (
                <button key={b.id} type="button" className={"chip" + (avatar.bodySize === b.id ? " active" : "")} onClick={() => onChange({ bodySize: b.id })}>{b.label}</button>
              ))}
            </div>

            <label className="field-label">Hair style</label>
            <div className="chip-row">
              {getHairStylesForGender(avatar.gender, avatar.hairStyle).map((h) => (
                <button key={h.id} type="button" className={"chip" + (avatar.hairStyle === h.id ? " active" : "")} onClick={() => onChange({ hairStyle: h.id })}>{h.label}</button>
              ))}
            </div>

            <label className="field-label">Hair color</label>
            <ColorPickerRow
              label="Hair color"
              value={avatar.hairColor}
              swatches={HAIR_COLORS}
              onChange={(hex) => onChange({ hairColor: hex })}
            />

            <label className="field-label">Face style</label>
            <div className="chip-row">
              {FACE_STYLES.map((f) => (
                <button key={f.id} type="button" className={"chip" + (avatar.faceStyle === f.id ? " active" : "")} onClick={() => onChange({ faceStyle: f.id })}>{f.label}</button>
              ))}
            </div>

            <label className="field-label">Facial hair</label>
            <div className="chip-row">
              {FACIAL_HAIR_STYLES.map((fh) => (
                <button key={fh.id} type="button" className={"chip" + ((avatar.facialHair ?? "none") === fh.id ? " active" : "")} onClick={() => onChange({ facialHair: fh.id })}>{fh.label}</button>
              ))}
            </div>

            <label className="field-label">Skin tone</label>
            <div className="chip-row">
              {SKIN_TONES.map((s) => (
                <button key={s.id} type="button" aria-label={s.label} title={s.label} className={"color-dot" + (avatar.skinTone === s.hex ? " active" : "")} style={{ background: s.hex }} onClick={() => onChange({ skinTone: s.hex })} />
              ))}
            </div>
          </div>
        )}

        {tab === "presets" && (
          <div className="stack">
            <label className="field-label">Quick full-outfit presets</label>
            <div className="chip-row">
              <button type="button" className={"chip" + (avatar.gender === "male" ? " active" : "")} onClick={() => onChange({ gender: "male" })}>Male</button>
              <button type="button" className={"chip" + (avatar.gender === "female" ? " active" : "")} onClick={() => onChange({ gender: "female" })}>Female</button>
            </div>
            <div className="chip-row">
              {CLOTHING_CATALOG.filter((c) => c.gender === avatar.gender).map((c) => {
                const isOwned = owned.includes(c.id);
                return (
                  <button key={c.id} type="button" className={"chip" + (avatar.clothingId === c.id ? " active" : "")} onClick={() => onPickClothing(c.id)}>
                    <span className="dot" style={{ background: c.topColor }} /> {c.name} {!isOwned && <span className="muted">· ♥{c.priceLikes}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ShapePreview({ shape }: { shape: RoomShapeId }) {
  const cells: [number, number][] = [];
  if (shape === "square") for (let x = 0; x < 10; x++) for (let y = 0; y < 10; y++) cells.push([x, y]);
  else if (shape === "medium-rect") for (let x = 0; x < 15; x++) for (let y = 0; y < 10; y++) cells.push([x, y]);
  else if (shape === "penthouse") for (let x = 0; x < 12; x++) for (let y = 0; y < 12; y++) cells.push([x, y]);
  else {
    for (let x = 0; x < 15; x++) for (let y = 0; y < 7; y++) cells.push([x, y]);
    for (let x = 0; x < 7; x++) for (let y = 7; y < 15; y++) cells.push([x, y]);
  }
  const pts = cells.map(([x, y]) => gridToWorld(x, y));
  const minX = Math.min(...pts.map((p) => p.x)) - TILE_W / 2;
  const maxX = Math.max(...pts.map((p) => p.x)) + TILE_W / 2;
  const minY = Math.min(...pts.map((p) => p.y)) - TILE_H / 2;
  const maxY = Math.max(...pts.map((p) => p.y)) + TILE_H / 2;
  return (
    <svg className="shape-preview" viewBox={minX + " " + minY + " " + (maxX - minX) + " " + (maxY - minY)}>
      {pts.map((p, i) => (
        <polygon key={i} points={p.x + "," + (p.y - TILE_H / 2) + " " + (p.x + TILE_W / 2) + "," + p.y + " " + p.x + "," + (p.y + TILE_H / 2) + " " + (p.x - TILE_W / 2) + "," + p.y} fill="rgba(168,85,247,0.35)" stroke="rgba(216,180,254,0.8)" strokeWidth={1.5} />
      ))}
    </svg>
  );
}
