import {
  AvatarConfig,
  Direction8,
  PlacedFurniture,
  RoomShapeId,
  VenueId,
  VENUES,
  resolveVenueId
} from "@studiofeed/shared";
import { tileKey } from "../engine/Pathfinding";

export interface VenueProp {
  id: string;
  kind: "stage" | "speaker" | "lounge" | "palm" | "bar" | "desk-pc" | "lamp" | "plant" | "table";
  /** Lounge seat style for venue seating (defaults to "booth"). */
  seat?: "chair" | "couch" | "booth" | "lounger";
  /** Multi-seat sofa/booth slot position so adjacent seats render as one continuous piece. */
  multiSlot?: "single" | "left" | "mid" | "right";
  /** Shared group id for multi-seat sofas/booths. */
  seatGroupId?: string;
  /** Table material theme. */
  table?: "wood" | "glass" | "marble" | "teak";
  /** Floor elevation level (0 = floor, 1 = stage deck). Speakers share the exact same level. */
  level?: number;
  x: number;
  y: number;
  label?: string;
  sittable?: boolean;
  facing?: Direction8;
}

export interface WorldNpc {
  id: string;
  x: number;
  y: number;
  facing: Direction8;
  avatar: AvatarConfig;
  replies: string[];
  homeX: number;
  homeY: number;
  sitting?: boolean;
  /** Optional NPC initial role in the venue stage/queue. */
  initialRole?: "stage" | "queue" | "seated" | "floor";
}

export type TileKind = "normal" | "stage" | "water" | "accent" | "dancefloor" | "sand" | "deck" | "ocean";

export interface SceneLayout {
  tiles: { x: number; y: number; kind?: TileKind }[];
  walkableTiles: Set<string>;
  spawn: { x: number; y: number };
  props: VenueProp[];
  npcs: WorldNpc[];
  deskPcTile?: { x: number; y: number };
  /** Tile directly inside the entrance door / beach gate (exit threshold). */
  doorTile: { x: number; y: number };
  /** Open-air beach venue (no enclosing walls). */
  outdoor?: boolean;
  /** Single-performer standing spot on the venue stage. */
  stageSpot?: { x: number; y: number; facing: Direction8 };
  /** Ordered visible stage queue spots (index 0 = #1 next up). */
  queueSpots?: { x: number; y: number; facing: Direction8 }[];
  /** Grid width & height for camera bounds and architectural framing. */
  width?: number;
  height?: number;
}

/** Add a 2-seat or 3-seat continuous sofa or VIP booth along the axis perpendicular to its facing. */
function addMultiSeat(
  props: VenueProp[],
  blocked: Set<string>,
  groupId: string,
  tiles: [number, number][],
  facing: Direction8,
  seat: "couch" | "booth"
) {
  tiles.forEach(([sx, sy], i) => {
    const multiSlot: VenueProp["multiSlot"] =
      tiles.length === 1 ? "single" : i === 0 ? "left" : i === tiles.length - 1 ? "right" : "mid";
    props.push({
      id: groupId + "-" + i,
      kind: "lounge",
      x: sx,
      y: sy,
      sittable: true,
      facing,
      seat,
      multiSlot,
      seatGroupId: groupId
    });
    blocked.add(tileKey(sx, sy));
  });
}

export function buildVenueLayout(rawVenueId: VenueId | string, propOverrides?: Record<string, { x: number; y: number; facing?: Direction8 }>): SceneLayout {
  const venueId = resolveVenueId(rawVenueId);
  const tiles: { x: number; y: number; kind?: TileKind }[] = [];
  const blocked = new Set<string>();
  const props: VenueProp[] = [];

  const isBeach =
    venueId === "ibiza-superclub" ||
    venueId === "rio-carnival" ||
    venueId === "miami-wynwood" ||
    venueId === "barcelona-mediterranean";
  const isBangkok = venueId === "bangkok-nightlife";
  const isBerlin = venueId === "berlin-underground";
  const isVegas = venueId === "las-vegas-strip";
  const isAmsterdam = venueId === "amsterdam-canals";
  const isMiami = venueId === "miami-wynwood";
  const isBudapest = venueId === "budapest-ruin-sparty";
  const isNYC = venueId === "nyc-boroughs";
  const isRio = venueId === "rio-carnival";
  const isIbiza = venueId === "ibiza-superclub";
  const isBarcelona = venueId === "barcelona-mediterranean";

  // Expanded 18 x 14 architectural cutaway diorama footprint
  const W = 18;
  const H = 14;

  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) {
      let kind: TileKind = "normal";

      // Raised DJ / live track stage platform at back center (x: 6..11, y: 0..2)
      if (y <= 2 && x >= 6 && x <= 11) {
        kind = "stage";
      }

      // Beachfront venues: ocean behind stage flanks, coastal terrace deck & sand
      if (isBeach) {
        if (y === 0 && !(x >= 6 && x <= 11)) {
          kind = "ocean";
          blocked.add(tileKey(x, y));
        } else if (kind !== "stage") {
          if (isMiami && x >= 13 && x <= 16 && y >= 6 && y <= 9) {
            // South Beach / Wynwood glowing pool deck
            kind = "water";
            blocked.add(tileKey(x, y));
          } else if (x >= 2 && x <= 15 && y >= 3 && y <= 10) {
            kind = "deck";
          } else {
            kind = "sand";
          }
        }
      }

      // Special architectural water features for Bangkok, Las Vegas, Amsterdam, Budapest
      if (kind === "normal") {
        if (isBangkok && x >= 14 && x <= 16 && y >= 7 && y <= 10) {
          // Songkran illuminated rooftop water-mist reflection pool
          kind = "water";
          blocked.add(tileKey(x, y));
        } else if (isVegas && x >= 7 && x <= 10 && y >= 7 && y <= 9) {
          // Las Vegas Strip glowing turquoise centerpiece pool
          kind = "water";
          blocked.add(tileKey(x, y));
        } else if (isAmsterdam && x >= 16 && x <= 17 && y >= 1 && y <= 12) {
          // Shimmering Dutch canal running alongside the cobblestone club terrace
          if (y === 5 || y === 6) {
            kind = "accent"; // Arched canal footbridge
          } else {
            kind = "water";
            blocked.add(tileKey(x, y));
          }
        } else if (isBudapest && x >= 7 && x <= 10 && y >= 6 && y <= 9) {
          // Budapest steaming aqua thermal bath ("Sparty") pool
          kind = "water";
          blocked.add(tileKey(x, y));
        }
      }

      // Glowing dancefloor zones
      if (kind === "normal" || kind === "deck") {
        if (isBerlin && x >= 5 && x <= 12 && y >= 4 && y <= 8) {
          kind = "dancefloor";
        } else if ((isBangkok || isAmsterdam) && x >= 6 && x <= 11 && y >= 4 && y <= 7) {
          kind = "dancefloor";
        } else if (isVegas && x >= 6 && x <= 11 && y >= 4 && y <= 5) {
          kind = "dancefloor";
        } else if ((isIbiza || isBarcelona || isMiami) && x >= 6 && x <= 11 && y >= 4 && y <= 6) {
          kind = "dancefloor";
        } else if (isRio && x >= 6 && x <= 11 && y >= 4 && y <= 7) {
          kind = "accent"; // Wave-mosaic baile dance promenade
        } else if (isNYC && x >= 6 && x <= 11 && y >= 4 && y <= 7) {
          kind = "accent"; // Warm acoustic listening rug/floor
        } else if (isBudapest && x >= 6 && x <= 11 && y >= 4 && y <= 5) {
          kind = "accent"; // Thermal deck coping in front of DJ stage
        }
      }

      // Additional subtle accent walkways
      if (kind === "normal") {
        if (isNYC && y >= 9 && x >= 4 && x <= 13) kind = "accent";
        if (isBudapest && (x === 6 || x === 11) && y >= 6 && y <= 9) kind = "accent";
        if (isVegas && (x === 6 || x === 11) && y >= 6 && y <= 10) kind = "accent";
      }

      tiles.push({ x, y, kind });
    }
  }

  // Main DJ & live track stage (centered on x: 6..11, y: 0..2)
  props.push({ id: "main-stage", kind: "stage", x: 8.5, y: 1, label: "Live DJ Stage" });
  for (let sx = 6; sx <= 11; sx++) {
    blocked.add(tileKey(sx, 0));
    blocked.add(tileKey(sx, 1));
    // Front stage deck (y = 2) reserved strictly for the single active stage performer
    blocked.add(tileKey(sx, 2));
  }

  // Stage speakers: EXACT same elevation (level: 0) and EXACT same forward facing ("SW" toward audience)
  props.push({ id: "spk-left", kind: "speaker", x: 5, y: 1, facing: "SW", level: 0 });
  props.push({ id: "spk-right", kind: "speaker", x: 12, y: 1, facing: "SW", level: 0 });
  blocked.add(tileKey(5, 1));
  blocked.add(tileKey(12, 1));

  // Single-performer stage spot + visible 4-spot auto-advancing queue line leading to stage steps
  const stageSpot = { x: 8, y: 2, facing: "SW" as Direction8 };
  const queueSpots: { x: number; y: number; facing: Direction8 }[] = [
    { x: 6, y: 3, facing: "NE" },
    { x: 5, y: 3, facing: "SE" },
    { x: 4, y: 3, facing: "SE" },
    { x: 3, y: 3, facing: "SE" }
  ];

  // Table material per city vibe
  const tableMat: NonNullable<VenueProp["table"]> = isBeach
    ? "teak"
    : isNYC || isBudapest || isAmsterdam
    ? "wood"
    : isIbiza || isVegas
    ? "marble"
    : "glass";

  // 1) Left multi-seat 3-seater sofa facing inward (SE) + coffee table + opposite accent chairs
  addMultiSeat(props, blocked, "sofa-left", [[1, 6], [1, 7], [1, 8]], "SE", "couch");
  props.push({ id: "table-left", kind: "table", x: 2, y: 7, table: tableMat });
  blocked.add(tileKey(2, 7));
  props.push({ id: "chair-left-1", kind: "lounge", x: 3, y: 6, sittable: true, facing: "NW", seat: "chair", multiSlot: "single" });
  props.push({ id: "chair-left-2", kind: "lounge", x: 3, y: 8, sittable: true, facing: "NW", seat: "chair", multiSlot: "single" });
  blocked.add(tileKey(3, 6));
  blocked.add(tileKey(3, 8));

  // 2) Left-front VIP 2-seat booth facing SW
  addMultiSeat(props, blocked, "booth-front-l", [[3, 11], [4, 11]], "SW", "booth");
  props.push({ id: "table-front-l", kind: "table", x: 3, y: 12, table: tableMat });
  blocked.add(tileKey(3, 12));

  // 3) Center-front 3-seat social sofa facing NE toward stage & pool/dancefloor
  addMultiSeat(props, blocked, "sofa-center", [[7, 12], [8, 12], [9, 12]], "NE", isVegas || isNYC ? "booth" : "couch");
  props.push({ id: "table-center", kind: "table", x: 8, y: 11, table: tableMat });
  blocked.add(tileKey(8, 11));

  // 4) Right lounge area — adapted around pool/canal venues so nothing overlaps water
  if (isAmsterdam) {
    // Canal is at x=16..17, so place 3-seat canal-side booth at x=13 facing NW/SW
    addMultiSeat(props, blocked, "booth-right", [[14, 7], [14, 8], [14, 9]], "NW", "booth");
    props.push({ id: "table-right", kind: "table", x: 13, y: 8, table: tableMat });
    blocked.add(tileKey(13, 8));
  } else if (isBangkok || isMiami) {
    // Pool is at x=13..16, y=6..10 — place VIP 3-seat cabana booth at back-right & front-right
    addMultiSeat(props, blocked, "booth-right", [[13, 4], [14, 4], [15, 4]], "SW", "booth");
    props.push({ id: "table-right", kind: "table", x: 14, y: 5, table: tableMat });
    blocked.add(tileKey(14, 5));
    addMultiSeat(props, blocked, "sofa-pool-front", [[13, 12], [14, 12]], "NE", "couch");
    props.push({ id: "table-pool-front", kind: "table", x: 13, y: 11, table: tableMat });
    blocked.add(tileKey(13, 11));
  } else if (isBeach) {
    // Ibiza, Rio, Barcelona: VIP 3-seat beach booth on right + ocean-breeze loungers at front-right
    addMultiSeat(props, blocked, "booth-right", [[15, 6], [15, 7], [15, 8]], "NW", "booth");
    props.push({ id: "table-right", kind: "table", x: 14, y: 7, table: tableMat });
    blocked.add(tileKey(14, 7));
    props.push({ id: "lounger-1", kind: "lounge", x: 12, y: 11, sittable: true, facing: "NE", seat: "lounger", multiSlot: "single" });
    props.push({ id: "lounger-2", kind: "lounge", x: 14, y: 11, sittable: true, facing: "NE", seat: "lounger", multiSlot: "single" });
    blocked.add(tileKey(12, 11));
    blocked.add(tileKey(14, 11));
  } else {
    // Berlin, NYC, Las Vegas, Budapest: spacious 3-seat VIP booth on right flank + accent chairs
    addMultiSeat(props, blocked, "booth-right", [[15, 6], [15, 7], [15, 8]], "NW", "booth");
    props.push({ id: "table-right", kind: "table", x: 14, y: 7, table: tableMat });
    blocked.add(tileKey(14, 7));
    props.push({ id: "chair-right-1", kind: "lounge", x: 13, y: 6, sittable: true, facing: "SE", seat: "chair", multiSlot: "single" });
    props.push({ id: "chair-right-2", kind: "lounge", x: 13, y: 8, sittable: true, facing: "SE", seat: "chair", multiSlot: "single" });
    blocked.add(tileKey(13, 6));
    blocked.add(tileKey(13, 8));
  }

  // Bar / listening counter (clear of canal & stage)
  const barPos = isAmsterdam ? { x: 14, y: 2 } : { x: 15, y: 2 };
  props.push({ id: "bar-1", kind: "bar", x: barPos.x, y: barPos.y });
  blocked.add(tileKey(barPos.x, barPos.y));

  // City-appropriate botanical & lighting accents
  if (isBeach || isBangkok || isVegas) {
    props.push({ id: "palm-1", kind: "palm", x: 1, y: 2 });
    props.push({ id: "palm-2", kind: "palm", x: isBangkok || isMiami ? 16 : 16, y: isBangkok || isMiami ? 4 : 11 });
    blocked.add(tileKey(1, 2));
    blocked.add(tileKey(16, isBangkok || isMiami ? 4 : 11));
    props.push({ id: "lamp-1", kind: "lamp", x: 1, y: 12 });
    blocked.add(tileKey(1, 12));
  } else {
    props.push({ id: "lamp-1", kind: "lamp", x: 1, y: 2 });
    props.push({ id: "lamp-2", kind: "lamp", x: isAmsterdam ? 14 : 16, y: 11 });
    props.push({ id: "plant-1", kind: "plant", x: 1, y: 12 });
    props.push({ id: "plant-2", kind: "plant", x: isAmsterdam ? 14 : 16, y: 4 });
    blocked.add(tileKey(1, 2));
    blocked.add(tileKey(isAmsterdam ? 14 : 16, 11));
    blocked.add(tileKey(1, 12));
    blocked.add(tileKey(isAmsterdam ? 14 : 16, 4));
  }

  // Apply Founder public-venue furniture layout overrides (if any)
  if (propOverrides) {
    const waterOrStage = new Set(
      tiles.filter((t) => t.kind === "water" || t.kind === "ocean" || t.kind === "stage").map((t) => tileKey(t.x, t.y))
    );
    for (const p of props) {
      const ov = propOverrides[p.id];
      if (!ov) continue;
      const oldKey = tileKey(p.x, p.y);
      if (!waterOrStage.has(oldKey)) blocked.delete(oldKey);
      p.x = ov.x;
      p.y = ov.y;
      if (ov.facing) p.facing = ov.facing;
      blocked.add(tileKey(p.x, p.y));
    }
  }

  const walkableTiles = new Set<string>();
  for (const t of tiles) {
    const k = tileKey(t.x, t.y);
    if (!blocked.has(k)) walkableTiles.add(k);
  }

  const npcs = buildVenueNpcs(venueId);

  return {
    tiles,
    walkableTiles,
    spawn: { x: 8, y: 10 },
    props,
    npcs,
    doorTile: { x: 0, y: 3 },
    outdoor: isBeach,
    stageSpot,
    queueSpots,
    width: W,
    height: H
  };
}

function buildVenueNpcs(venueId: VenueId): WorldNpc[] {
  const venueIdx = Math.max(0, VENUES.findIndex((v) => v.id === venueId));
  interface CityNpcSpec {
    names: [string, string, string, string];
    lines: [string[], string[], string[], string[]];
    skin: [string, string, string, string];
    hair: [AvatarConfig["hairStyle"], AvatarConfig["hairStyle"], AvatarConfig["hairStyle"], AvatarConfig["hairStyle"]];
    hairCol: [string, string, string, string];
    tops: [string, string, string, string];
    hats: [AvatarConfig["hat"], AvatarConfig["hat"], AvatarConfig["hat"], AvatarConfig["hat"]];
  }

  const SPECS: Record<VenueId, CityNpcSpec> = {
    "bangkok-nightlife": {
      names: ["Ploy", "Natt", "Mali", "Khao"],
      lines: [
        ["Silom skyline looks unreal tonight — hop in the stage queue!", "Thonglor beats + night-market lanterns = #1 nightlife vibe."],
        ["Waiting my turn on stage! Click the queue line to jump in behind me.", "Drop a 👍 when the rooftop bass kicks in!"],
        ["Plenty of room on this rooftop sofa — come sit by the mist deck!", "Love the Songkran glow lights along the skyline."],
        ["Just grabbed a mango soda at the sky bar. What track are you spinning?"]
      ],
      skin: ["#e6b896", "#d89b6a", "#f1c7a6", "#c98b5b"],
      hair: ["ponytail", "fade", "long", "slick"],
      hairCol: ["#18181b", "#1c1917", "#3b1d14", "#27272a"],
      tops: ["#ec4899", "#f59e0b", "#a855f7", "#06b6d4"],
      hats: ["beanie", "none", "bucket-hat", "snapback"]
    },
    "berlin-underground": {
      names: ["Lukas", "Freya", "Milo", "Kira"],
      lines: [
        ["48-hour warehouse marathon — concrete walls make the sub-bass hit!", "Step up to the queue if you brought a heavy groove."],
        ["Next up on the Kraftwerk Basement decks — keeping it raw and hypnotic.", "More than 10 downvotes pulls the set, so bring heat."],
        ["Grab a spot on the warehouse sofa and feel the floor vibrate.", "Strobe shafts through the catwalks look wild tonight."],
        ["Best underground acoustics in Europe, hands down."]
      ],
      skin: ["#f5d0b5", "#fde2cf", "#d89b6a", "#f1c7a6"],
      hair: ["slick", "bob", "afro", "wavy"],
      hairCol: ["#18181b", "#d4b483", "#18181b", "#5c341f"],
      tops: ["#1e293b", "#334155", "#0f172a", "#475569"],
      hats: ["cap", "beanie", "none", "none"]
    },
    "ibiza-superclub": {
      names: ["Mateo", "Sofia", "Luca", "Elena"],
      lines: [
        ["Balearic sunset turning into a full-on house & techno residency!", "Queue up by the terrace steps to play your 30s set."],
        ["Waiting for my slot on the Sunset Terrace — house grooves all night!", "Every upvote earns you ❤️ Likes."],
        ["This whitewashed VIP sofa has the best view of the sea and stage!", "Come sit — there's room for three on this couch."],
        ["Day-to-night energy on the Ibiza terrace never misses."]
      ],
      skin: ["#d89b6a", "#e8b48c", "#c68652", "#f3c6a5"],
      hair: ["wavy", "long", "fade", "ponytail"],
      hairCol: ["#3b2314", "#18181b", "#452414", "#a8793e"],
      tops: ["#f8fafc", "#fb923c", "#38bdf8", "#f43f5e"],
      hats: ["backwards-snapback", "none", "none", "bucket-hat"]
    },
    "rio-carnival": {
      names: ["Thiago", "Camila", "Rafael", "Bia"],
      lines: [
        ["Botafogo bay energy is electric! Baile funk + Carnival percussion!", "Jump in the stage queue and light up the promenade."],
        ["Next up on the Carnival Sound System — get ready to dance!", "Click anywhere on the floor if you want to step out of line."],
        ["Love these coastal mosaic tiles — pull up a seat on the sofa!", "Sugarloaf bay looks magical under the festival banners."],
        ["Rio nights hit different when the whole crowd is moving!"]
      ],
      skin: ["#b57445", "#c98b5b", "#8d5524", "#d89b6a"],
      hair: ["afro", "buns", "fade", "long"],
      hairCol: ["#18181b", "#18181b", "#18181b", "#3b2314"],
      tops: ["#10b981", "#facc15", "#06b6d4", "#f97316"],
      hats: ["snapback", "none", "cap", "none"]
    },
    "nyc-boroughs": {
      names: ["Devon", "Maya", "Tariq", "Zoe"],
      lines: [
        ["Welcome to the Borough Listening Room — all-night vinyl & live sets!", "Queue by the stage steps to spin your track."],
        ["Got a fresh Brooklyn crate ready for my turn on stage.", "Warm wood acoustics make every snare snap."],
        ["These velvet booths seat three — sit down and soak in the vinyl wall!", "Speakeasy warmth with skyline views."],
        ["From listening bars to warehouse DJs, NYC has every sound."]
      ],
      skin: ["#8d5524", "#d89b6a", "#6e3f1d", "#f1c7a6"],
      hair: ["afro", "ponytail", "fade", "bob"],
      hairCol: ["#18181b", "#3b1d14", "#18181b", "#7c2d12"],
      tops: ["#b45309", "#1d4ed8", "#1f2937", "#be123c"],
      hats: ["beanie", "beanie", "fedora", "none"]
    },
    "las-vegas-strip": {
      names: ["Jaxon", "Chloe", "Andre", "Tessa"],
      lines: [
        ["Headliner production on the Strip — LED pillars & glowing pool deck!", "Join the stage queue for your main-stage moment."],
        ["Up next on the Strip Residency deck — turning the bass all the way up!", "Vote 👍 to stack Likes for the performer."],
        ["VIP pool booth has open seats — slide in next to me!", "Turquoise pool glow under neon skyscrapers is pure Vegas."],
        ["Pool party straight into mega-club marathon!"]
      ],
      skin: ["#e6b896", "#f5d0b5", "#8d5524", "#d89b6a"],
      hair: ["slick", "long", "fade", "wavy"],
      hairCol: ["#3b2314", "#d9a05b", "#18181b", "#452414"],
      tops: ["#d946ef", "#06b6d4", "#f8fafc", "#eab308"],
      hats: ["backwards-snapback", "none", "snapback", "none"]
    },
    "amsterdam-canals": {
      names: ["Bram", "Lotte", "Sven", "Nora"],
      lines: [
        ["Canal-side electronic nights under the orange festival banners!", "Hop in the stage queue to spin a set by the bridge."],
        ["Next on the Canal Sound booth — bringing crisp European house!", "Love the reflection of the gable houses on the water."],
        ["Grab a seat on the canal-side sofa! Plenty of space for friends.", "Street festival energy meets cozy Dutch courtyard."],
        ["Nothing beats an electronic set right along the canal."]
      ],
      skin: ["#fde2cf", "#f5d0b5", "#e6b896", "#f1c7a6"],
      hair: ["wavy", "bob", "slick", "ponytail"],
      hairCol: ["#b5843f", "#c99748", "#452414", "#6b3e26"],
      tops: ["#f97316", "#0ea5e9", "#1e293b", "#f59e0b"],
      hats: ["cap", "beanie", "none", "bucket-hat"]
    },
    "miami-wynwood": {
      names: ["Carlos", "Valeria", "Dante", "Isabella"],
      lines: [
        ["Wynwood mural walls + South Beach glowing pool = pure Miami heat!", "Step into the queue to spin your Latin or house groove."],
        ["Queued up next on the open-air stage — bringing percussion!", "Neon palms look incredible tonight."],
        ["Come chill on the poolside sofa — two spots open right here!", "Love the geometric street-art murals behind the deck."],
        ["Open-air rhythms and warm breeze all night long."]
      ],
      skin: ["#c98b5b", "#d89b6a", "#b57445", "#e6b896"],
      hair: ["fade", "long", "wavy", "buns"],
      hairCol: ["#18181b", "#291810", "#18181b", "#3b2314"],
      tops: ["#ec4899", "#06b6d4", "#f8fafc", "#facc15"],
      hats: ["snapback", "none", "backwards-snapback", "none"]
    },
    "barcelona-mediterranean": {
      names: ["Marc", "Laia", "Pau", "Clara"],
      lines: [
        ["Late-starting Mediterranean nights under sandstone arches!", "Join the coastal stage queue whenever you're ready."],
        ["Up next on the Indie & Electronic Plaza — warm twilight synths!", "That sea breeze off the boardwalk feels amazing."],
        ["Take a seat on the terrace sofa — awesome view of the stage!", "Amber and electric-blue lights over the coast."],
        ["The night is just getting started in Barcelona!"]
      ],
      skin: ["#e6b896", "#f1c7a6", "#d89b6a", "#e8b48c"],
      hair: ["wavy", "ponytail", "slick", "bob"],
      hairCol: ["#291810", "#452414", "#18181b", "#5c341f"],
      tops: ["#38bdf8", "#f59e0b", "#1e293b", "#f43f5e"],
      hats: ["none", "none", "fedora", "cap"]
    },
    "budapest-ruin-sparty": {
      names: ["Bence", "Eszter", "Zoltan", "Hanna"],
      lines: [
        ["Welcome to the Courtyard Ruin & Thermal Sparty!", "Warm string lights over a steaming aqua bath — jump in the stage queue!"],
        ["Next up above the thermal pool! Dropping late-night Budapest beats.", "Click the stage or queue line to claim your spot."],
        ["These eclectic vintage sofas seat three — come hang out by the bath!", "Love the warm steam rising off the aqua thermal deck."],
        ["Ruin-bar courtyard energy plus a thermal bath party — nowhere else like it!"]
      ],
      skin: ["#f5d0b5", "#fde2cf", "#e6b896", "#f1c7a6"],
      hair: ["slick", "long", "fade", "afro"],
      hairCol: ["#3b2314", "#6b3e26", "#18181b", "#291810"],
      tops: ["#2dd4bf", "#f59e0b", "#475569", "#a855f7"],
      hats: ["beanie", "beanie", "none", "none"]
    }
  };

  const s = SPECS[venueId];
  const makeAvatar = (i: 0 | 1 | 2 | 3, gender: "male" | "female"): AvatarConfig => ({
    displayName: s.names[i],
    gender,
    clothingId: gender === "female" ? "f-cropped-neon" : "m-street-hoodie",
    topStyle: (["bomber", "hoodie", "cropped", "tee", "tank", "overshirt", "buttondown", "sweater"] as const)[(i + venueIdx) % 8],
    topColor: s.tops[i],
    bottomStyle: (["baggy", "cargo", "jeans", "shorts", "trousers", "skirt", "joggers"] as const)[(i * 2 + venueIdx) % 7],
    bottomColor: "#1f2937",
    shoeStyle: (["runners", "hightops", "skate", "chelsea", "sneakers", "loafers"] as const)[(i + venueIdx) % 6],
    shoeColor: "#f1f5f9",
    hairStyle: s.hair[i],
    hairColor: s.hairCol[i],
    bodySize: i === 3 ? "broad" : i === 2 ? "slim" : "athletic",
    faceStyle: i === 0 ? "cool" : i === 1 ? "expressive" : i === 2 ? "friendly" : "classic",
    skinTone: s.skin[i],
    hat: s.hats[i],
    jewelry: (["gold-chain", "watch", "hoop-earrings", "layered-chain", "silver-chain", "none"] as const)[(i + venueIdx) % 6],
    glasses: (["aviators", "none", "round-wire", "none", "wayfarers", "rimless"] as const)[(i * 3 + venueIdx) % 6]
  });

  return [
    // NPC 0: Starts performing on stage (home floor spot is near dancefloor when finished)
    {
      id: "npc-" + venueId + "-0",
      x: 8,
      y: 2,
      homeX: 9,
      homeY: 5,
      facing: "SW",
      avatar: makeAvatar(0, "male"),
      replies: s.lines[0],
      initialRole: "stage"
    },
    // NPC 1: Starts in Stage Queue Spot #1 (home spot is near left dancefloor when finished)
    {
      id: "npc-" + venueId + "-1",
      x: 6,
      y: 3,
      homeX: 6,
      homeY: 5,
      facing: "NE",
      avatar: makeAvatar(1, "female"),
      replies: s.lines[1],
      initialRole: "queue"
    },
    // NPC 2: Seated on the left 3-seat sofa (slot [1, 6]), leaving [1, 7] & [1, 8] open right next to them!
    {
      id: "npc-" + venueId + "-2",
      x: 1,
      y: 6,
      homeX: 1,
      homeY: 6,
      facing: "SE",
      sitting: true,
      avatar: makeAvatar(2, "female"),
      replies: s.lines[2],
      initialRole: "seated"
    },
    // NPC 3: Hanging out near the bar / lounge
    {
      id: "npc-" + venueId + "-3",
      x: 12,
      y: 5,
      homeX: 12,
      homeY: 5,
      facing: "SW",
      avatar: makeAvatar(3, "male"),
      replies: s.lines[3],
      initialRole: "floor"
    }
  ];
}

export function buildPrivateRoomLayout(
  shape: RoomShapeId,
  placedFurniture: PlacedFurniture[],
  floorDecalIds: Set<string>
): SceneLayout {
  const tiles: { x: number; y: number; kind?: TileKind }[] = [];

  if (shape === "square") {
    // 10 x 10
    for (let x = 0; x < 10; x++) {
      for (let y = 0; y < 10; y++) {
        tiles.push({ x, y, kind: "normal" });
      }
    }
  } else if (shape === "medium-rect") {
    // 10 x 15
    for (let x = 0; x < 10; x++) {
      for (let y = 0; y < 15; y++) {
        tiles.push({ x, y, kind: "normal" });
      }
    }
  } else {
    // Large V-Shape: two connected isometric wings forming an unmistakable notched V-shape studio diorama
    const seen = new Set<string>();
    for (let x = 0; x < 15; x++) {
      for (let y = 0; y < 7; y++) {
        seen.add(tileKey(x, y));
        tiles.push({ x, y, kind: "normal" });
      }
    }
    for (let x = 0; x < 7; x++) {
      for (let y = 7; y < 15; y++) {
        const k = tileKey(x, y);
        if (!seen.has(k)) {
          seen.add(k);
          tiles.push({ x, y, kind: "normal" });
        }
      }
    }
  }

  // Studio PC is now a real moveable & rotatable furniture item in placedFurniture
  const pcFurn = placedFurniture.find((f) => f.itemId === "studio-desk-pc");
  const deskPcTile = pcFurn ? { x: pcFurn.x, y: pcFurn.y } : undefined;
  const props: VenueProp[] = [];

  const blocked = new Set<string>();
  for (const furn of placedFurniture) {
    if (!floorDecalIds.has(furn.itemId)) {
      blocked.add(tileKey(furn.x, furn.y));
    }
  }

  const walkableTiles = new Set<string>();
  for (const t of tiles) {
    const k = tileKey(t.x, t.y);
    if (!blocked.has(k)) walkableTiles.add(k);
  }

  return {
    tiles,
    walkableTiles,
    spawn: { x: 4, y: 4 },
    props,
    npcs: [],
    deskPcTile,
    doorTile: { x: 0, y: 3 }
  };
}
