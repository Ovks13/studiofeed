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
  kind: "stage" | "speaker" | "lounge" | "palm" | "bar" | "desk-pc" | "lamp" | "plant" | "table" | "cabana";
  /** Lounge seat style for venue seating (defaults to "booth"). */
  seat?: "chair" | "couch" | "booth" | "lounger" | "cabana";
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
  /** Open-air beach / poolside outdoor venue (no enclosing walls). */
  outdoor?: boolean;
  /** Single-performer standing spot on the venue stage (behind DJ booth). */
  stageSpot?: { x: number; y: number; facing: Direction8 };
  /** Ordered visible stage queue spots on the right side of the stage (index 0 = #1 next up). */
  queueSpots?: { x: number; y: number; facing: Direction8 }[];
  /** Grid width & height for camera bounds and architectural framing. */
  width?: number;
  height?: number;
}

/** Add a 2-seat or 3-seat continuous sofa, VIP booth, or cabana daybed focused on the stage. */
function addMultiSeat(
  props: VenueProp[],
  blocked: Set<string>,
  groupId: string,
  tiles: [number, number][],
  facing: Direction8,
  seat: "couch" | "booth" | "cabana"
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

export function buildVenueLayout(
  rawVenueId: VenueId | string,
  propOverrides?: Record<string, { x: number; y: number; facing?: Direction8 }>
): SceneLayout {
  const venueId = resolveVenueId(rawVenueId);
  const tiles: { x: number; y: number; kind?: TileKind }[] = [];
  const blocked = new Set<string>();
  const props: VenueProp[] = [];

  const isOutdoor =
    venueId === "ibiza-superclub" ||
    venueId === "rio-carnival" ||
    venueId === "miami-wynwood" ||
    venueId === "barcelona-mediterranean" ||
    venueId === "las-vegas-strip" ||
    venueId === "budapest-ruin-sparty";
  const isBeach =
    venueId === "ibiza-superclub" ||
    venueId === "rio-carnival" ||
    venueId === "miami-wynwood" ||
    venueId === "barcelona-mediterranean";
  const isBangkok = venueId === "bangkok-nightlife";
  const isBerlin = venueId === "berlin-underground";
  const isVegas = venueId === "las-vegas-strip";
  const isAmsterdam = venueId === "amsterdam-canals";
  const isBudapest = venueId === "budapest-ruin-sparty";
  const isNYC = venueId === "nyc-boroughs";

  // Grand 50 x 50 public nightlife venue footprint (rooftops, basements & outdoor resorts)
  const W = 50;
  const H = 50;

  // Main DJ & live track stage: centered along back wall (x: 19..30, y: 0..4)
  const STAGE_X0 = 19;
  const STAGE_X1 = 30;
  const STAGE_Y1 = 4;

  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) {
      let kind: TileKind = "normal";

      if (y <= STAGE_Y1 && x >= STAGE_X0 && x <= STAGE_X1) {
        kind = "stage";
      } else if (isOutdoor) {
        if (isBeach && y <= 1 && (x < STAGE_X0 - 1 || x > STAGE_X1 + 4)) {
          kind = "ocean";
          blocked.add(tileKey(x, y));
        } else if (
          (isVegas || isBudapest || venueId === "miami-wynwood") &&
          x >= 19 &&
          x <= 30 &&
          y >= 24 &&
          y <= 32
        ) {
          // Glowing poolside / thermal bath centerpiece surrounded by cabanas & loungers
          kind = "water";
          blocked.add(tileKey(x, y));
        } else if (x >= 18 && x <= 31 && y >= 6 && y <= 13) {
          kind = "dancefloor";
        } else if (x >= 12 && x <= 38 && y >= 5 && y <= 23) {
          kind = "deck";
        } else {
          kind = isBeach ? "sand" : "deck";
        }
      } else {
        // Rooftops & Basements (Bangkok, Berlin, NYC, Amsterdam)
        if (isAmsterdam && x >= 45 && x <= 48 && y >= 2 && y <= 47) {
          if (y === 12 || y === 13 || y === 28 || y === 29) {
            kind = "accent"; // Arched canal footbridges
          } else {
            kind = "water";
            blocked.add(tileKey(x, y));
          }
        } else if (isBangkok && x >= 39 && x <= 44 && y >= 14 && y <= 24) {
          // Bangkok rooftop infinity reflection pool
          kind = "water";
          blocked.add(tileKey(x, y));
        } else if (x >= 18 && x <= 31 && y >= 6 && y <= 13) {
          kind = isNYC ? "accent" : "dancefloor";
        } else if ((x === 17 || x === 32) && y >= 6 && y <= 26) {
          kind = "accent";
        }
      }

      tiles.push({ x, y, kind });
    }
  }

  // Stage prop & blocked deck (reserved strictly for single active performer)
  props.push({ id: "main-stage", kind: "stage", x: 24.5, y: 2, label: "Live DJ Stage" });
  for (let sx = STAGE_X0; sx <= STAGE_X1; sx++) {
    for (let sy = 0; sy <= STAGE_Y1; sy++) {
      blocked.add(tileKey(sx, sy));
    }
  }

  // Both stage speakers at EXACT same elevation (level: 0) & EXACT same forward facing ("S" toward audience)
  // Positioned at y = 3 so the back-right corner stairs at (31, 1) stay 100% clear!
  props.push({ id: "spk-left", kind: "speaker", x: 18, y: 3, facing: "S", level: 0 });
  props.push({ id: "spk-right", kind: "speaker", x: 31, y: 3, facing: "S", level: 0 });
  blocked.add(tileKey(18, 3));
  blocked.add(tileKey(31, 3));

  // Single-performer standing spot behind the DJ booth facing crowd ("S")
  const stageSpot = { x: 24, y: 1, facing: "S" as Direction8 };

  // Right-side stage queue line leading directly to back-right corner stairs at (31, 1)
  const queueSpots: { x: number; y: number; facing: Direction8 }[] = [
    { x: 32, y: 1, facing: "W" },
    { x: 32, y: 2, facing: "N" },
    { x: 32, y: 3, facing: "N" },
    { x: 32, y: 4, facing: "N" },
    { x: 32, y: 5, facing: "N" }
  ];

  const tableMat: NonNullable<VenueProp["table"]> = isOutdoor
    ? "teak"
    : isNYC || isAmsterdam
    ? "wood"
    : "glass";

  // Helper to safely add a prop if tile is free
  const addProp = (p: VenueProp) => {
    const k = tileKey(p.x, p.y);
    if (blocked.has(k)) return;
    props.push(p);
    blocked.add(k);
  };

  // ==================== STAGE-FOCUSED SEATING AREAS (ALL FOCUSED ON STAGE!) ====================
  if (isOutdoor) {
    // 1) Immediate Left Stage-Facing Beach Chairs & Shaded Cabana (visible right on entry!)
    for (const [bx, by] of [
      [15, 8], [15, 10], [15, 12],
      [13, 8], [13, 10], [13, 12]
    ] as [number, number][]) {
      addProp({ id: "lounger-l-" + bx + "-" + by, kind: "lounge", x: bx, y: by, sittable: true, facing: "NE", seat: "lounger", multiSlot: "single" });
    }
    addMultiSeat(props, blocked, "cabana-left-1", [[10, 8], [10, 9], [10, 10]], "NE", "cabana");
    addProp({ id: "tbl-cab-l1", kind: "table", x: 11, y: 9, table: tableMat });
    addMultiSeat(props, blocked, "cabana-left-2", [[10, 14], [10, 15], [10, 16]], "NE", "cabana");
    addProp({ id: "tbl-cab-l2", kind: "table", x: 11, y: 15, table: tableMat });

    // 2) Immediate Right Stage-Facing Beach Chairs & Shaded Cabanas (clear of right-side queue at x=32)
    for (const [bx, by] of [
      [35, 8], [35, 10], [35, 12],
      [37, 8], [37, 10], [37, 12]
    ] as [number, number][]) {
      addProp({ id: "lounger-r-" + bx + "-" + by, kind: "lounge", x: bx, y: by, sittable: true, facing: "NW", seat: "lounger", multiSlot: "single" });
    }
    addMultiSeat(props, blocked, "cabana-right-1", [[40, 8], [40, 9], [40, 10]], "NW", "cabana");
    addProp({ id: "tbl-cab-r1", kind: "table", x: 39, y: 9, table: tableMat });
    addMultiSeat(props, blocked, "cabana-right-2", [[40, 14], [40, 15], [40, 16]], "NW", "cabana");
    addProp({ id: "tbl-cab-r2", kind: "table", x: 39, y: 15, table: tableMat });

    // 3) Center-Front Stage-Facing VIP Cabanas & Beach Lounger Rows (facing "N" straight at DJ booth!)
    addMultiSeat(props, blocked, "cabana-front-l", [[19, 16], [20, 16], [21, 16]], "N", "cabana");
    addProp({ id: "tbl-cab-fl", kind: "table", x: 20, y: 15, table: tableMat });
    addMultiSeat(props, blocked, "cabana-front-r", [[28, 16], [29, 16], [30, 16]], "N", "cabana");
    addProp({ id: "tbl-cab-fr", kind: "table", x: 29, y: 15, table: tableMat });

    for (const rx of [19, 21, 23, 26, 28, 30]) {
      addProp({ id: "lounger-mid-" + rx, kind: "lounge", x: rx, y: 20, sittable: true, facing: "N", seat: "lounger", multiSlot: "single" });
    }

    // 4) Expansive Outer 50x50 Beach / Poolside Cabana & Lounger Clusters (all facing stage!)
    for (const cy of [24, 31, 38]) {
      addMultiSeat(props, blocked, "cabana-west-" + cy, [[8, cy], [8, cy + 1], [8, cy + 2]], "NE", "cabana");
      addProp({ id: "tbl-cw-" + cy, kind: "table", x: 9, y: cy + 1, table: tableMat });
      addMultiSeat(props, blocked, "cabana-east-" + cy, [[41, cy], [41, cy + 1], [41, cy + 2]], "NW", "cabana");
      addProp({ id: "tbl-ce-" + cy, kind: "table", x: 40, y: cy + 1, table: tableMat });
    }
    for (const rx of [18, 22, 27, 31]) {
      addMultiSeat(props, blocked, "cabana-south-" + rx, [[rx, 36], [rx + 1, 36], [rx + 2, 36]], "N", "cabana");
      addProp({ id: "tbl-cs-" + rx, kind: "table", x: rx + 1, y: 35, table: tableMat });
    }
    for (const rx of [14, 17, 20, 23, 26, 29, 32, 35]) {
      addProp({ id: "lounger-far-" + rx, kind: "lounge", x: rx, y: 42, sittable: true, facing: "N", seat: "lounger", multiSlot: "single" });
    }

    // Palm trees & resort beach bars
    for (const [px, py] of [
      [14, 4], [36, 4], [8, 6], [42, 6], [6, 18], [43, 18], [12, 32], [38, 32], [10, 44], [40, 44]
    ] as [number, number][]) {
      addProp({ id: "palm-" + px + "-" + py, kind: "palm", x: px, y: py });
    }
    addProp({ id: "bar-west", kind: "bar", x: 6, y: 12 });
    addProp({ id: "bar-east", kind: "bar", x: 43, y: 12 });
  } else {
    // ==================== 50x50 ROOFTOPS & BASEMENTS (Bangkok, Berlin, NYC, Amsterdam) ====================
    // 1) Left Stage-Facing VIP Booths & Sofas (visible right on entry, facing "NE" toward stage!)
    addMultiSeat(props, blocked, "booth-left-1", [[15, 8], [15, 9], [15, 10]], "NE", "booth");
    addProp({ id: "tbl-bl1", kind: "table", x: 16, y: 9, table: tableMat });
    addMultiSeat(props, blocked, "booth-left-2", [[15, 13], [15, 14], [15, 15]], "NE", "couch");
    addProp({ id: "tbl-bl2", kind: "table", x: 16, y: 14, table: tableMat });
    addMultiSeat(props, blocked, "booth-left-3", [[11, 8], [11, 9], [11, 10]], "NE", "booth");
    addProp({ id: "tbl-bl3", kind: "table", x: 12, y: 9, table: tableMat });
    addMultiSeat(props, blocked, "booth-left-4", [[11, 13], [11, 14], [11, 15]], "NE", "booth");
    addProp({ id: "tbl-bl4", kind: "table", x: 12, y: 14, table: tableMat });

    // 2) Right Stage-Facing VIP Booths & Sofas (clear of right-side queue at x=32, facing "NW" toward stage!)
    addMultiSeat(props, blocked, "booth-right-1", [[35, 8], [35, 9], [35, 10]], "NW", "booth");
    addProp({ id: "tbl-br1", kind: "table", x: 34, y: 9, table: tableMat });
    addMultiSeat(props, blocked, "booth-right-2", [[35, 13], [35, 14], [35, 15]], "NW", "couch");
    addProp({ id: "tbl-br2", kind: "table", x: 34, y: 14, table: tableMat });

    // 3) Center-Front Tiered Stage-Facing Lounge Rows (facing "N" straight at DJ booth!)
    addMultiSeat(props, blocked, "sofa-front-l", [[19, 16], [20, 16], [21, 16]], "N", "couch");
    addProp({ id: "tbl-sfl", kind: "table", x: 20, y: 15, table: tableMat });
    addMultiSeat(props, blocked, "sofa-front-c", [[23, 16], [24, 16], [25, 16]], "N", "booth");
    addProp({ id: "tbl-sfc", kind: "table", x: 24, y: 15, table: tableMat });
    addMultiSeat(props, blocked, "sofa-front-r", [[28, 16], [29, 16], [30, 16]], "N", "couch");
    addProp({ id: "tbl-sfr", kind: "table", x: 29, y: 15, table: tableMat });

    // Second & Third Stadium-Tiered Stage-Facing Seating Rows across the 50x50 venue
    for (const rowY of [21, 27, 34, 41]) {
      for (const sx of [14, 20, 26, 32]) {
        addMultiSeat(props, blocked, "tier-" + rowY + "-" + sx, [[sx, rowY], [sx + 1, rowY], [sx + 2, rowY]], "N", rowY % 2 === 1 ? "booth" : "couch");
        addProp({ id: "tbl-t-" + rowY + "-" + sx, kind: "table", x: sx + 1, y: rowY - 1, table: tableMat });
      }
    }

    // Side Wing VIP Lounges (facing inward toward stage)
    for (const cy of [20, 27, 35]) {
      addMultiSeat(props, blocked, "wing-west-" + cy, [[7, cy], [7, cy + 1], [7, cy + 2]], "NE", "booth");
      addProp({ id: "tbl-ww-" + cy, kind: "table", x: 8, y: cy + 1, table: tableMat });
      if (!isAmsterdam && !(isBangkok && cy < 26)) {
        addMultiSeat(props, blocked, "wing-east-" + cy, [[41, cy], [41, cy + 1], [41, cy + 2]], "NW", "booth");
        addProp({ id: "tbl-we-" + cy, kind: "table", x: 40, y: cy + 1, table: tableMat });
      }
    }

    // Bars, lamps & plants
    addProp({ id: "bar-west", kind: "bar", x: 7, y: 12 });
    addProp({ id: "bar-east", kind: "bar", x: isAmsterdam ? 42 : 42, y: 10 });
    for (const [lx, ly] of [
      [14, 5], [36, 5], [9, 17], [38, 17], [12, 30], [37, 30], [12, 43], [37, 43]
    ] as [number, number][]) {
      addProp({ id: "lamp-" + lx + "-" + ly, kind: isBangkok ? "palm" : "lamp", x: lx, y: ly });
    }
    for (const [px, py] of [[16, 4], [34, 4], [6, 6], [42, 6]] as [number, number][]) {
      addProp({ id: "plant-" + px + "-" + py, kind: isBerlin ? "lamp" : "plant", x: px, y: py });
    }
  }

  // Apply Founder custom venue prop relocations (if any)
  if (propOverrides) {
    for (const p of props) {
      const ov = propOverrides[p.id];
      if (!ov) continue;
      blocked.delete(tileKey(p.x, p.y));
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
    spawn: { x: 24, y: 11 },
    props,
    npcs,
    doorTile: { x: 0, y: 11 },
    outdoor: isOutdoor,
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
      x: 24,
      y: 1,
      homeX: 23,
      homeY: 8,
      facing: "S",
      avatar: makeAvatar(0, "male"),
      replies: s.lines[0],
      initialRole: "stage"
    },
    // NPC 1: Starts in Stage Queue Spot #1 (home spot is near left dancefloor when finished)
    {
      id: "npc-" + venueId + "-1",
      x: 32,
      y: 1,
      homeX: 27,
      homeY: 9,
      facing: "W",
      avatar: makeAvatar(1, "female"),
      replies: s.lines[1],
      initialRole: "queue"
    },
    // NPC 2: Seated on the left 3-seat sofa (slot [1, 6]), leaving [1, 7] & [1, 8] open right next to them!
    {
      id: "npc-" + venueId + "-2",
      x: 15,
      y: 9,
      homeX: 15,
      homeY: 9,
      facing: "NE",
      sitting: true,
      avatar: makeAvatar(2, "female"),
      replies: s.lines[2],
      initialRole: "seated"
    },
    // NPC 3: Hanging out near the bar / lounge
    {
      id: "npc-" + venueId + "-3",
      x: 28,
      y: 9,
      homeX: 28,
      homeY: 9,
      facing: "N",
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
