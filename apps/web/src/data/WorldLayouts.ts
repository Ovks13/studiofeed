import {
  AvatarConfig,
  Direction8,
  PlacedFurniture,
  RoomShapeId,
  VenueId,
  VENUES,
  resolveVenueId,
  getFurnitureFootprintTiles
} from "@studiofeed/shared";
import { tileKey } from "../engine/Pathfinding";

export interface VenueProp {
  id: string;
  kind: "stage" | "speaker" | "lounge" | "palm" | "bar" | "desk-pc" | "lamp" | "plant" | "table" | "cabana";
  /** Lounge seat style for venue seating (defaults to "booth"). */
  seat?: "chair" | "couch" | "booth" | "lounger" | "cabana" | "bistro" | "chrome" | "ottoman" | "pouf";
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
  /** Back-left corner stage exit stair tile (performers leave the stage here). */
  stageExitSpot?: { x: number; y: number; facing: Direction8 };
  /** Walkable floor tile just below the back-left exit stairs where performers step off. */
  stageExitFloorSpot?: { x: number; y: number; facing: Direction8 };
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

/** True for the four diagonal Direction8 values that render venue furniture straight-on (90 degrees on screen). */
function isDiagonalFacing(f: Direction8): boolean {
  return f === "NE" || f === "NW" || f === "SE" || f === "SW";
}

/**
 * Snap diagonal venue-furniture facings onto the isometric grid.
 * Multi-seat sofas / booths / cabanas keep their backrest along the row they are laid out on:
 * rows along grid X face N or S, rows along grid Y face E or W. Single seats snap to the
 * neighbouring cardinal facing closest to where they already point.
 */
function snapVenueFurnitureToIsometricFacings(props: VenueProp[]) {
  const groups = new Map<string, VenueProp[]>();
  for (const p of props) {
    if (!p.facing || !isDiagonalFacing(p.facing)) continue;
    if (p.seatGroupId && p.multiSlot && p.multiSlot !== "single") {
      if (!groups.has(p.seatGroupId)) groups.set(p.seatGroupId, []);
      groups.get(p.seatGroupId)!.push(p);
    }
  }
  const grouped = new Set<VenueProp>();
  for (const members of groups.values()) {
    for (const m of members) grouped.add(m);
  }
  // Include every member of an affected group (even ones already cardinal) so the row stays uniform.
  for (const p of props) {
    if (p.seatGroupId && groups.has(p.seatGroupId)) grouped.add(p);
  }
  for (const p of props) {
    if (!p.facing || !isDiagonalFacing(p.facing) || grouped.has(p)) continue;
    p.facing = nearestCardinalFacing(p.facing);
  }
  for (const members of groups.values()) {
    const all = props.filter((p) => p.seatGroupId === members[0].seatGroupId);
    const xs = new Set(all.map((p) => p.x));
    const ys = new Set(all.map((p) => p.y));
    const alongX = xs.size >= ys.size;
    const f = members[0].facing!;
    let snapped: Direction8;
    if (alongX) snapped = f === "SE" || f === "SW" ? "S" : "N";
    else snapped = f === "NE" || f === "SE" ? "E" : "W";
    for (const m of all) m.facing = snapped;
  }
}

function nearestCardinalFacing(f: Direction8): Direction8 {
  switch (f) {
    case "NE": return "N";
    case "NW": return "N";
    case "SE": return "S";
    case "SW": return "S";
    default: return f;
  }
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
    venueId === "mexico-city-roma-plaza" ||
    venueId === "las-vegas-strip" ||
    venueId === "sydney-harbour-deck" ||
    venueId === "tokyo-shibuya-sky" ||
    venueId === "nyc-boroughs" ||
    venueId === "bangkok-nightlife" ||
    venueId === "iceland-aurora-lagoon" ||
    venueId === "seoul-hongdae-night";

  // 50x50 expansive public venue grid
  const W = 50;
  const H = 50;

  // Stage at top-center (x: 19..30, y: 0..4) — preserved across all 10 venues
  const STAGE_X0 = 19;
  const STAGE_X1 = 30;
  const STAGE_Y1 = 4;

  // ── 1. Bespoke 50x50 floor, dancefloor & water/sand/deck geometry per city ──
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let kind: TileKind = "normal";

      if (x >= STAGE_X0 && x <= STAGE_X1 && y <= STAGE_Y1) {
        kind = "stage";
      } else if (venueId === "bangkok-nightlife") {
        // Bangkok: Octagonal sky-market dancefloor + east Songkran splash pool with teak deck
        const dx = Math.abs(x - 24.5);
        const dy = Math.abs(y - 9.5);
        if (dx <= 6 && dy <= 4.5 && dx + dy <= 8.5) kind = "dancefloor";
        else if (x >= 35 && x <= 41 && y >= 8 && y <= 15) {
          kind = "water";
          blocked.add(tileKey(x, y));
        } else if (x >= 34 && x <= 42 && y >= 7 && y <= 16) kind = "deck";
        else if ((x === 9 || x === 39) && y >= 6 && y <= 40) kind = "accent";
      } else if (venueId === "berlin-underground") {
        // Berlin: Stark sunken industrial rectangular techno pit + brutalist concrete aisles
        if (x >= 19 && x <= 30 && y >= 6 && y <= 15) kind = "dancefloor";
        else if ((x === 18 || x === 31) && y >= 6 && y <= 38) kind = "accent";
        else if (y === 16 && x >= 12 && x <= 37) kind = "accent";
      } else if (venueId === "ibiza-superclub") {
        // Ibiza: Night coastal yacht-deck club — open scenic ocean bay in back-left (visible in default camera!),
        // teak wooden deck around glowing magenta/cyan LED dancefloor, golden sand bonfire & beanbag lounge
        if ((y >= 46 && x <= 34) || (x <= 2 && y >= 27) || (x >= 1 && x <= 14 && y <= 8)) {
          kind = "ocean";
          blocked.add(tileKey(x, y));
        } else if (x >= 19 && x <= 31 && y >= 6 && y <= 13) kind = "dancefloor";
        else if ((x >= 17 && x <= 37 && y >= 5 && y <= 15) || (y <= 4 && x >= 17 && x <= 36)) kind = "deck";
        else if (x >= 46 || (y <= 1 && x >= 32)) kind = "accent";
        else kind = "sand";
      } else if (venueId === "rio-carnival") {
        // Rio: Copacabana mosaic plaza + circular Carnival dancefloor + southern golden beach & ocean surf
        const dist = Math.hypot(x - 24.5, y - 10);
        if (dist <= 5.5) kind = "dancefloor";
        else if (y >= 44) {
          kind = "ocean";
          blocked.add(tileKey(x, y));
        } else if (y >= 32 || x >= 41) kind = "sand";
        else if (y === 31 && x < 41) kind = "deck";
      } else if (venueId === "nyc-boroughs") {
        // NYC: Downtown Manhattan hardwood listening floor + twin vinyl hi-fi alcoves
        if (x >= 20 && x <= 29 && y >= 6 && y <= 13) kind = "dancefloor";
        else if ((x >= 10 && x <= 15 && y >= 8 && y <= 15) || (x >= 34 && x <= 39 && y >= 8 && y <= 15)) {
          kind = "deck";
        } else if (y === 17 && x >= 10 && x <= 39) kind = "accent";
      } else if (venueId === "las-vegas-strip") {
        // Las Vegas: Twin flanking Strip dance pads framing centerpiece illuminated fountain pool!
        if (x >= 23 && x <= 26 && y >= 13 && y <= 18) {
          kind = "water";
          blocked.add(tileKey(x, y));
        } else if (
          (x >= 16 && x <= 21 && y >= 6 && y <= 13) ||
          (x >= 28 && x <= 33 && y >= 6 && y <= 13)
        ) {
          kind = "dancefloor";
        } else if (x >= 22 && x <= 27 && y >= 12 && y <= 19) kind = "deck";
        else if (y === 20 && x >= 12 && x <= 37) kind = "accent";
      } else if (venueId === "tokyo-shibuya-sky") {
        // Tokyo: Shibuya cyber-neon crosswalk dancefloor + sunken glowing koi reflection water border (east) + izakaya terrace (west)!
        if (x >= 35 && x <= 39 && y >= 7 && y <= 17) {
          kind = "water";
          blocked.add(tileKey(x, y));
        } else if (x >= 34 && x <= 40 && y >= 6 && y <= 18) {
          kind = "deck";
        } else if (x >= 18 && x <= 31 && y >= 6 && y <= 14) {
          kind = ((x + y) % 3 === 0) ? "accent" : "dancefloor";
        } else if (x >= 10 && x <= 15 && y >= 10 && y <= 18) {
          kind = "deck";
        }
      } else if (venueId === "miami-wynwood") {
        // Miami Beach: Coral-sunset illustrated beach stage & oceanfront lounge — open scenic ocean bay in back-left
        // (visible in default camera!), warm golden sand beach, boardwalk deck strips & turquoise/coral dancefloor
        if ((y >= 46 && x <= 34) || (x <= 2 && y >= 27) || (x >= 1 && x <= 14 && y <= 8)) {
          kind = "ocean";
          blocked.add(tileKey(x, y));
        } else if (x >= 19 && x <= 30 && y >= 6 && y <= 14) kind = "dancefloor";
        else if (
          (x >= 17 && x <= 33 && y === 5) ||
          (x >= 23 && x <= 26 && y >= 15 && y <= 35) ||
          (x >= 43 && x <= 44 && y >= 5 && y <= 38)
        ) kind = "deck";
        else if (x >= 46 || (y <= 1 && x >= 32)) kind = "accent";
        else kind = "sand";
      } else if (venueId === "mexico-city-roma-plaza") {
        // Mexico City: CDMX Roma rooftop terrace — sunken central mosaic dancefloor ringed by talavera tile borders,
        // terracotta colonnade terrace strips along both sides & ochre terrace bands front and back.
        const cdmxOval = Math.pow((x - 24.5) / 6.4, 2) + Math.pow((y - 10.5) / 4.6, 2);
        const cdmxRing = Math.pow((x - 24.5) / 8.2, 2) + Math.pow((y - 10.5) / 6.2, 2);
        if (cdmxOval <= 1) {
          kind = "dancefloor";
        } else if (cdmxRing <= 1) {
          kind = "accent";
        } else if ((x >= 4 && x <= 7) || (x >= 42 && x <= 45)) {
          if (y >= 6 && y <= 44) kind = "deck";
        } else if ((y >= 45 && y <= 47 && x >= 8 && x <= 41) || (y === 5 && ((x >= 9 && x <= 17) || (x >= 33 && x <= 40)))) {
          kind = "deck";
        } else if ((x === 9 || x === 40) && y >= 20 && y <= 42 && y % 3 === 0) {
          kind = "accent";
        }
      } else if (venueId === "seoul-hongdae-night") {
        // Seoul: Hongdae curved-edge LED K-club center dancefloor + modern hanok courtyard timber decks!
        const kCurve = Math.pow((x - 24.5) / 6.8, 2) + Math.pow((y - 10) / 4.6, 2);
        if (kCurve <= 1) {
          kind = "dancefloor";
        } else if (
          (y >= 16 && y <= 18 && x >= 15 && x <= 34) ||
          ((x >= 12 && x <= 15) && y >= 9 && y <= 17) ||
          ((x >= 34 && x <= 37) && y >= 9 && y <= 17)
        ) {
          kind = "deck";
        } else if (y === 15 && x >= 17 && x <= 32) {
          kind = "accent";
        }
      } else if (venueId === "sydney-harbour-deck") {
        // Sydney: Shimmering Harbour water edge (east) + golden timber boardwalk + curved coastal dancefloor!
        if (x >= 41) {
          kind = "ocean";
          blocked.add(tileKey(x, y));
        } else if (x >= 38 && x <= 40) kind = "deck";
        else if (x >= 18 && x <= 31 && y >= 6 && y <= 13) kind = "dancefloor";
        else if (y >= 36 && x < 38) kind = "sand";
        else if (x >= 8 && x <= 14 && y >= 14 && y <= 20) {
          kind = "water";
          blocked.add(tileKey(x, y));
        }
      } else if (venueId === "london-soho-arches") {
        // London: Victorian red-brick railway arches + arched Soho club floor + brick gallery aisles!
        if (x >= 19 && x <= 30 && y >= 6 && y <= 14) kind = "dancefloor";
        else if ((x === 15 || x === 34) && y >= 6 && y <= 36) kind = "accent";
        else if (y === 18 && x >= 11 && x <= 38) kind = "deck";
      } else if (venueId === "iceland-aurora-lagoon") {
        // Reykjavík: Glowing milky-ice-blue geothermal hot-spring lagoon + dark volcanic basalt deck!
        if (x >= 20 && x <= 29 && y >= 13 && y <= 18) {
          kind = "water";
          blocked.add(tileKey(x, y));
        } else if (x >= 19 && x <= 30 && y >= 6 && y <= 12) kind = "dancefloor";
        else if (x >= 18 && x <= 31 && y >= 12 && y <= 19) kind = "deck";
        else if ((x === 13 || x === 36) && y >= 6 && y <= 36) kind = "accent";
      }

      tiles.push({ x, y, kind });
    }
  }

  // Stage boundary: keep stage interior clear except back-right corner access stairs at (31, 1)
  for (let x = STAGE_X0; x <= STAGE_X1; x++) {
    for (let y = 0; y <= STAGE_Y1; y++) {
      if (!(x === 24 && y === 1) && !(x === STAGE_X1 && y === 1)) {
        blocked.add(tileKey(x, y));
      }
    }
  }

  // Single-performer stage spot behind DJ booth
  const stageSpot = { x: 24, y: 1, facing: "S" as Direction8 };

  // Right-side stage queue line leading directly into back-right corner stairs (31, 1)
  const queueSpots: { x: number; y: number; facing: Direction8 }[] = [
    { x: 32, y: 1, facing: "W" },
    { x: 32, y: 2, facing: "N" },
    { x: 32, y: 3, facing: "N" },
    { x: 32, y: 4, facing: "N" },
    { x: 32, y: 5, facing: "N" }
  ];

  // Ensure queue spots and back-right stair entry are always walkable
  for (const qs of queueSpots) blocked.delete(tileKey(qs.x, qs.y));
  blocked.delete(tileKey(31, 1));

  // Backstage corridor along y = 1: back-left EXIT stairs (18, 1) <-> performer spot (24, 1) <-> back-right ENTRY stairs (31, 1).
  // Performers enter strictly from the right (queue -> (31, 1) -> DJ booth) and leave strictly to the left (DJ booth -> (18, 1)).
  // These stage tiles stay walkable for the scripted stage routes only; manual player movement treats them as off-limits.
  const stageExitSpot = { x: 18, y: 1, facing: "W" as Direction8 };
  const stageExitFloorSpot = { x: 18, y: 2, facing: "S" as Direction8 };
  for (let x = stageExitSpot.x; x <= STAGE_X1 + 1; x++) blocked.delete(tileKey(x, 1));

  // Helper to add a prop safely (skipping water/ocean/stage tiles)
  const tileMap = new Map<string, TileKind>();
  for (const t of tiles) tileMap.set(tileKey(t.x, t.y), t.kind ?? "normal");
  const isClearFloor = (x: number, y: number) => {
    const k = tileMap.get(tileKey(x, y));
    return k !== undefined && k !== "water" && k !== "ocean" && k !== "stage";
  };

  const addProp = (p: VenueProp) => {
    if (!isClearFloor(p.x, p.y)) return;
    props.push(p);
    blocked.add(tileKey(p.x, p.y));
  };

  // Both stage speakers pointing the EXACT SAME direction (facing: "S") at the exact same level (level: 0)
  props.push({ id: "spk-l", kind: "speaker", x: 18, y: 3, facing: "S", level: 0 });
  props.push({ id: "spk-r", kind: "speaker", x: 31, y: 3, facing: "S", level: 0 });
  blocked.add(tileKey(18, 3));
  blocked.add(tileKey(31, 3));

  // ── 2. Bespoke Stage-Focused Seating, Bars & Props per City (No 2 Identical!) ──
  if (venueId === "bangkok-nightlife") {
    for (const [gx, gy, facing] of [
      [13, 14, "NE"], [13, 21, "NE"], [20, 19, "N"], [26, 19, "N"],
      [16, 27, "N"], [24, 27, "N"], [33, 22, "NW"], [35, 29, "NW"]
    ] as [number, number, Direction8][]) {
      addMultiSeat(props, blocked, "bkk-sofa-" + gx + "-" + gy, [[gx, gy], [gx + 1, gy], [gx + 2, gy]], facing, "couch");
      addProp({ id: "bkk-tbl-" + gx + "-" + gy, kind: "table", x: gx + 1, y: gy - 1, table: "teak" });
    }
    addProp({ id: "bar-market-1", kind: "bar", x: 7, y: 11 });
    addProp({ id: "bar-market-2", kind: "bar", x: 7, y: 19 });
    for (const [px, py] of [[15, 5], [34, 6], [42, 10], [42, 15], [10, 26], [38, 25]] as [number, number][]) {
      addProp({ id: "bkk-palm-" + px + "-" + py, kind: "palm", x: px, y: py });
    }
  } else if (venueId === "berlin-underground") {
    for (const [gx, gy, facing] of [
      [11, 11, "NE"], [11, 19, "NE"], [14, 26, "N"], [21, 20, "N"],
      [27, 20, "N"], [22, 28, "N"], [35, 13, "NW"], [35, 22, "NW"], [33, 30, "NW"]
    ] as [number, number, Direction8][]) {
      addMultiSeat(props, blocked, "ber-booth-" + gx + "-" + gy, [[gx, gy], [gx + 1, gy], [gx + 2, gy]], facing, "booth");
      addProp({ id: "ber-tbl-" + gx + "-" + gy, kind: "table", x: gx + 1, y: gy - 1, table: "glass" });
    }
    addProp({ id: "bar-bunker-w", kind: "bar", x: 6, y: 15 });
    addProp({ id: "bar-bunker-e", kind: "bar", x: 42, y: 16 });
    for (const [lx, ly] of [[17, 5], [35, 5], [16, 17], [33, 17], [16, 25], [33, 25]] as [number, number][]) {
      addProp({ id: "ber-lamp-" + lx + "-" + ly, kind: "lamp", x: lx, y: ly });
    }
  } else if (venueId === "ibiza-superclub") {
    for (const [lx, ly, facing] of [
      [16, 10, "NE"], [15, 12, "NE"], [15, 15, "NE"],
      [18, 18, "N"], [21, 18, "N"], [25, 18, "N"], [28, 18, "N"], [31, 18, "N"],
      [35, 12, "NW"], [35, 15, "NW"], [19, 25, "N"], [23, 25, "N"], [27, 25, "N"]
    ] as [number, number, Direction8][]) {
      addProp({ id: "ibz-lng-" + lx + "-" + ly, kind: "lounge", x: lx, y: ly, sittable: true, facing, seat: "lounger" });
    }
    for (const [cx, cy, facing] of [
      [8, 21, "NE"], [16, 22, "N"], [24, 22, "N"], [33, 21, "NW"], [37, 10, "NW"], [20, 31, "N"], [29, 31, "N"]
    ] as [number, number, Direction8][]) {
      addMultiSeat(props, blocked, "ibz-cab-" + cx + "-" + cy, [[cx, cy], [cx + 1, cy]], facing, "cabana");
      addProp({ id: "ibz-tbl-" + cx + "-" + cy, kind: "table", x: cx + 1, y: cy - 1, table: "marble" });
    }
    addProp({ id: "bar-ibiza", kind: "bar", x: 39, y: 17 });
    for (const [px, py] of [[15, 5], [35, 5], [7, 19], [40, 12], [14, 29], [36, 29]] as [number, number][]) {
      addProp({ id: "ibz-palm-" + px + "-" + py, kind: "palm", x: px, y: py });
    }
  } else if (venueId === "rio-carnival") {
    for (const [lx, ly, facing] of [
      [14, 12, "NE"], [15, 16, "NE"], [18, 19, "N"], [21, 20, "N"], [24, 20, "N"],
      [27, 20, "N"], [30, 19, "N"], [33, 16, "NW"], [35, 12, "NW"],
      [16, 27, "N"], [20, 28, "N"], [24, 28, "N"], [28, 28, "N"], [32, 27, "N"]
    ] as [number, number, Direction8][]) {
      addProp({ id: "rio-lng-" + lx + "-" + ly, kind: "lounge", x: lx, y: ly, sittable: true, facing, seat: "lounger" });
    }
    for (const [cx, cy, facing] of [
      [9, 17, "NE"], [13, 23, "NE"], [23, 24, "N"], [33, 23, "NW"], [37, 17, "NW"],
      [18, 34, "N"], [28, 34, "N"]
    ] as [number, number, Direction8][]) {
      addMultiSeat(props, blocked, "rio-cab-" + cx + "-" + cy, [[cx, cy], [cx + 1, cy]], facing, "cabana");
      addProp({ id: "rio-tbl-" + cx + "-" + cy, kind: "table", x: cx + 1, y: cy - 1, table: "teak" });
    }
    addProp({ id: "bar-botafogo", kind: "bar", x: 8, y: 11 });
    for (const [px, py] of [[15, 5], [34, 5], [11, 13], [38, 13], [12, 31], [37, 31]] as [number, number][]) {
      addProp({ id: "rio-palm-" + px + "-" + py, kind: "palm", x: px, y: py });
    }
  } else if (venueId === "nyc-boroughs") {
    for (const [gx, gy, facing] of [
      [11, 12, "NE"], [35, 12, "NW"], [15, 19, "NE"], [21, 20, "N"], [27, 20, "N"],
      [33, 19, "NW"], [18, 27, "N"], [24, 28, "N"], [30, 27, "N"]
    ] as [number, number, Direction8][]) {
      addMultiSeat(props, blocked, "nyc-booth-" + gx + "-" + gy, [[gx, gy], [gx + 1, gy], [gx + 2, gy]], facing, (gx + gy) % 2 === 0 ? "couch" : "booth");
      addProp({ id: "nyc-tbl-" + gx + "-" + gy, kind: "table", x: gx + 1, y: gy - 1, table: "marble" });
    }
    addProp({ id: "bar-soho", kind: "bar", x: 7, y: 13 });
    addProp({ id: "bar-vinyl", kind: "bar", x: 41, y: 13 });
    for (const [lx, ly] of [[16, 5], [34, 5], [10, 18], [39, 18], [16, 25], [33, 25]] as [number, number][]) {
      addProp({ id: "nyc-lamp-" + lx + "-" + ly, kind: "lamp", x: lx, y: ly });
    }
  } else if (venueId === "las-vegas-strip") {
    for (const [cx, cy, facing] of [
      [11, 12, "NE"], [13, 18, "NE"], [16, 23, "N"], [23, 24, "N"],
      [30, 23, "N"], [34, 18, "NW"], [36, 12, "NW"]
    ] as [number, number, Direction8][]) {
      addMultiSeat(props, blocked, "veg-cab-" + cx + "-" + cy, [[cx, cy], [cx + 1, cy]], facing, "cabana");
      addProp({ id: "veg-tbl-" + cx + "-" + cy, kind: "table", x: cx + 1, y: cy - 1, table: "marble" });
    }
    for (const [lx, ly, facing] of [
      [18, 16, "N"], [20, 16, "N"], [29, 16, "N"], [31, 16, "N"],
      [19, 28, "N"], [23, 28, "N"], [27, 28, "N"], [31, 28, "N"]
    ] as [number, number, Direction8][]) {
      addProp({ id: "veg-lng-" + lx + "-" + ly, kind: "lounge", x: lx, y: ly, sittable: true, facing, seat: "lounger" });
    }
    addProp({ id: "bar-strip-w", kind: "bar", x: 8, y: 15 });
    addProp({ id: "bar-strip-e", kind: "bar", x: 41, y: 15 });
    for (const [px, py] of [[14, 5], [35, 5], [14, 21], [35, 21], [18, 32], [31, 32]] as [number, number][]) {
      addProp({ id: "veg-palm-" + px + "-" + py, kind: "palm", x: px, y: py });
    }
  } else if (venueId === "tokyo-shibuya-sky") {
    for (const [gx, gy, facing] of [
      [11, 13, "NE"], [11, 21, "NE"], [18, 19, "N"], [25, 19, "N"],
      [17, 27, "N"], [25, 27, "N"], [34, 22, "NW"], [41, 14, "NW"]
    ] as [number, number, Direction8][]) {
      addMultiSeat(props, blocked, "tok-sofa-" + gx + "-" + gy, [[gx, gy], [gx + 1, gy], [gx + 2, gy]], facing, "couch");
      addProp({ id: "tok-tbl-" + gx + "-" + gy, kind: "table", x: gx + 1, y: gy - 1, table: "wood" });
    }
    for (const [bx, by, seat] of [
      [16, 14, "bistro"], [17, 14, "chrome"], [32, 14, "bistro"], [21, 16, "ottoman"], [28, 16, "pouf"]
    ] as [number, number, VenueProp["seat"]][]) {
      addProp({ id: "tok-mix-" + bx + "-" + by, kind: "lounge", x: bx, y: by, sittable: true, facing: "N", seat });
    }
    addProp({ id: "bar-izakaya", kind: "bar", x: 7, y: 14 });
    addProp({ id: "bar-shibuya", kind: "bar", x: 42, y: 16 });
    for (const [lx, ly] of [[15, 5], [34, 5], [14, 25], [35, 25], [18, 23], [31, 23]] as [number, number][]) {
      addProp({ id: "tok-lamp-" + lx + "-" + ly, kind: "lamp", x: lx, y: ly });
    }
  } else if (venueId === "miami-wynwood") {
    for (const [lx, ly, facing] of [
      [17, 10, "NE"], [17, 13, "NE"], [17, 16, "NE"],
      [19, 19, "N"], [23, 19, "N"], [27, 19, "N"], [31, 19, "N"],
      [19, 27, "N"], [24, 27, "N"], [29, 27, "N"]
    ] as [number, number, Direction8][]) {
      addProp({ id: "mia-lng-" + lx + "-" + ly, kind: "lounge", x: lx, y: ly, sittable: true, facing, seat: "lounger" });
    }
    for (const [cx, cy, facing] of [
      [10, 20, "NE"], [17, 23, "N"], [25, 23, "N"], [34, 15, "NW"], [34, 22, "NW"], [22, 32, "N"]
    ] as [number, number, Direction8][]) {
      addMultiSeat(props, blocked, "mia-cab-" + cx + "-" + cy, [[cx, cy], [cx + 1, cy]], facing, "cabana");
      addProp({ id: "mia-tbl-" + cx + "-" + cy, kind: "table", x: cx + 1, y: cy - 1, table: "marble" });
    }
    addProp({ id: "bar-wynwood", kind: "bar", x: 39, y: 12 });
    for (const [px, py] of [[17, 5], [34, 5], [8, 19], [38, 19], [16, 33], [33, 33]] as [number, number][]) {
      addProp({ id: "mia-palm-" + px + "-" + py, kind: "palm", x: px, y: py });
    }
  } else if (venueId === "mexico-city-roma-plaza") {
    // CDMX Roma Rooftop: terracotta / turquoise talavera / marigold lounge sofas facing the stage, mixed chairs, rooftop bars
    for (const [gx, gy, facing] of [
      [13, 9, "NE"], [12, 16, "NE"], [12, 22, "NE"],
      [34, 9, "NW"], [35, 16, "NW"], [35, 22, "NW"],
      [18, 20, "N"], [28, 20, "N"], [19, 27, "N"], [27, 27, "N"]
    ] as [number, number, Direction8][]) {
      addMultiSeat(props, blocked, "cdmx-sofa-" + gx + "-" + gy, [[gx, gy], [gx + 1, gy], [gx + 2, gy]], facing, "couch");
      addProp({ id: "cdmx-tbl-" + gx + "-" + gy, kind: "table", x: gx + 1, y: gy + 1, table: (gx + gy) % 2 === 0 ? "teak" : "marble" });
    }
    for (const [sx, sy, seat, facing] of [
      [17, 17, "bistro", "NE"], [32, 17, "chrome", "NW"], [20, 23, "ottoman", "N"], [29, 23, "pouf", "N"],
      [16, 24, "chrome", "NE"], [33, 24, "bistro", "NW"], [22, 31, "pouf", "N"], [27, 31, "ottoman", "N"]
    ] as [number, number, VenueProp["seat"], Direction8][]) {
      addProp({ id: "cdmx-mix-" + sx + "-" + sy, kind: "lounge", x: sx, y: sy, sittable: true, facing, seat });
    }
    addProp({ id: "bar-roma", kind: "bar", x: 8, y: 13 });
    addProp({ id: "bar-cdmx", kind: "bar", x: 41, y: 13 });
    for (const [lx, ly] of [[15, 5], [34, 5], [11, 27], [38, 27], [17, 33], [32, 33]] as [number, number][]) {
      addProp({ id: "cdmx-lamp-" + lx + "-" + ly, kind: "lamp", x: lx, y: ly });
    }
    for (const [px, py] of [[10, 7], [39, 7], [10, 36], [39, 36]] as [number, number][]) {
      addProp({ id: "cdmx-plant-" + px + "-" + py, kind: "plant", x: px, y: py });
    }
  } else if (venueId === "seoul-hongdae-night") {
    for (const [gx, gy, facing] of [
      [12, 13, "NE"], [12, 21, "NE"], [18, 19, "N"], [25, 19, "N"],
      [35, 13, "NW"], [35, 21, "NW"], [19, 26, "N"], [27, 26, "N"]
    ] as [number, number, Direction8][]) {
      addMultiSeat(props, blocked, "seo-vip-" + gx + "-" + gy, [[gx, gy], [gx + 1, gy], [gx + 2, gy]], facing, "booth");
      addProp({ id: "seo-tbl-" + gx + "-" + gy, kind: "table", x: gx + 1, y: gy - 1, table: "glass" });
    }
    for (const [sx, sy, seat] of [
      [16, 15, "chrome"], [33, 15, "chrome"], [21, 17, "ottoman"], [28, 17, "pouf"], [24, 17, "ottoman"]
    ] as [number, number, VenueProp["seat"]][]) {
      addProp({ id: "seo-mix-" + sx + "-" + sy, kind: "lounge", x: sx, y: sy, sittable: true, facing: "N", seat });
    }
    addProp({ id: "bar-hongdae", kind: "bar", x: 8, y: 14 });
    addProp({ id: "bar-itaewon", kind: "bar", x: 40, y: 14 });
    for (const [lx, ly] of [[15, 5], [34, 5], [16, 22], [33, 22], [18, 29], [31, 29]] as [number, number][]) {
      addProp({ id: "seo-lamp-" + lx + "-" + ly, kind: "lamp", x: lx, y: ly });
    }
  } else if (venueId === "sydney-harbour-deck") {
    // Sydney Harbour & Bondi Deck: coastal loungers, white-sail cabanas, chrome café chairs & teak tables facing stage!
    for (const [lx, ly, facing] of [
      [16, 13, "NE"], [16, 16, "NE"], [19, 17, "N"], [22, 17, "N"], [26, 17, "N"], [29, 17, "N"],
      [34, 13, "NW"], [34, 16, "NW"], [36, 20, "NW"]
    ] as [number, number, Direction8][]) {
      addProp({ id: "syd-lng-" + lx + "-" + ly, kind: "lounge", x: lx, y: ly, sittable: true, facing, seat: "lounger" });
    }
    for (const [cx, cy, seat] of [[17, 11, "chrome"], [32, 11, "chrome"], [21, 15, "pouf"], [28, 15, "ottoman"]] as [number, number, VenueProp["seat"]][]) {
      addProp({ id: "syd-mix-" + cx + "-" + cy, kind: "lounge", x: cx, y: cy, sittable: true, facing: "N", seat });
    }
    for (const [cx, cy, facing] of [
      [11, 22, "NE"], [19, 22, "N"], [27, 22, "N"], [34, 24, "NW"], [22, 29, "N"]
    ] as [number, number, Direction8][]) {
      addMultiSeat(props, blocked, "syd-cab-" + cx + "-" + cy, [[cx, cy], [cx + 1, cy]], facing, "cabana");
      addProp({ id: "syd-tbl-" + cx + "-" + cy, kind: "table", x: cx + 1, y: cy - 1, table: "teak" });
    }
    addProp({ id: "bar-bondi", kind: "bar", x: 9, y: 11 });
    for (const [px, py] of [[15, 5], [35, 5], [14, 20], [36, 10], [36, 28], [16, 30]] as [number, number][]) {
      addProp({ id: "syd-palm-" + px + "-" + py, kind: "palm", x: px, y: py });
    }
  } else if (venueId === "london-soho-arches") {
    // London Soho & East End Arches: tufted plaid/velvet booths, slatted-back bistro chairs, chrome chairs & ottomans!
    for (const [gx, gy, facing] of [
      [11, 12, "NE"], [11, 20, "NE"], [18, 19, "N"], [25, 19, "N"],
      [35, 12, "NW"], [35, 20, "NW"], [20, 26, "N"], [28, 26, "N"]
    ] as [number, number, Direction8][]) {
      addMultiSeat(props, blocked, "lon-booth-" + gx + "-" + gy, [[gx, gy], [gx + 1, gy], [gx + 2, gy]], facing, "booth");
      addProp({ id: "lon-tbl-" + gx + "-" + gy, kind: "table", x: gx + 1, y: gy - 1, table: "wood" });
    }
    for (const [bx, by, seat] of [
      [16, 14, "bistro"], [17, 14, "bistro"], [32, 14, "bistro"], [33, 14, "bistro"],
      [21, 16, "chrome"], [28, 16, "chrome"], [23, 16, "ottoman"], [26, 16, "pouf"]
    ] as [number, number, VenueProp["seat"]][]) {
      addProp({ id: "lon-mix-" + bx + "-" + by, kind: "lounge", x: bx, y: by, sittable: true, facing: "N", seat });
    }
    addProp({ id: "bar-soho-lon", kind: "bar", x: 7, y: 15 });
    addProp({ id: "bar-eastend", kind: "bar", x: 41, y: 15 });
    for (const [lx, ly] of [[15, 5], [34, 5], [14, 17], [35, 17], [15, 24], [34, 24]] as [number, number][]) {
      addProp({ id: "lon-lamp-" + lx + "-" + ly, kind: "lamp", x: lx, y: ly });
    }
  } else {
    // Reykjavík Aurora Lagoon: heated Nordic cabanas, wood-frame Nordic knit sofas, woven poufs & basalt bath loungers!
    for (const [lx, ly, facing] of [
      [16, 13, "NE"], [16, 16, "NE"], [32, 13, "NW"], [32, 16, "NW"],
      [20, 21, "N"], [24, 21, "N"], [28, 21, "N"]
    ] as [number, number, Direction8][]) {
      addProp({ id: "ice-lng-" + lx + "-" + ly, kind: "lounge", x: lx, y: ly, sittable: true, facing, seat: "lounger" });
    }
    for (const [px, py, seat] of [
      [17, 10, "pouf"], [32, 10, "pouf"], [17, 18, "ottoman"], [32, 18, "ottoman"],
      [18, 20, "chrome"], [31, 20, "chrome"]
    ] as [number, number, VenueProp["seat"]][]) {
      addProp({ id: "ice-mix-" + px + "-" + py, kind: "lounge", x: px, y: py, sittable: true, facing: "N", seat });
    }
    for (const [cx, cy, facing] of [
      [11, 15, "NE"], [14, 24, "NE"], [23, 25, "N"], [33, 24, "NW"], [36, 15, "NW"]
    ] as [number, number, Direction8][]) {
      addMultiSeat(props, blocked, "ice-cab-" + cx + "-" + cy, [[cx, cy], [cx + 1, cy]], facing, "cabana");
      addProp({ id: "ice-tbl-" + cx + "-" + cy, kind: "table", x: cx + 1, y: cy - 1, table: "wood" });
    }
    addProp({ id: "bar-reykjavik", kind: "bar", x: 8, y: 12 });
    addProp({ id: "bar-aurora", kind: "bar", x: 40, y: 12 });
    for (const [lx, ly] of [[15, 5], [34, 5], [17, 19], [32, 19], [16, 28], [33, 28]] as [number, number][]) {
      addProp({ id: "ice-lamp-" + lx + "-" + ly, kind: "lamp", x: lx, y: ly });
    }
  }

  // Mix in slatted bistro chairs, chrome café chairs, ottomans & woven poufs near the front lounges across all venues!
  const mixSpots: [number, number, VenueProp["seat"]][] = [
    [17, 12, venueId === "tokyo-shibuya-sky" || venueId === "mexico-city-roma-plaza" || venueId === "nyc-boroughs" ? "bistro" : "chrome"],
    [32, 12, venueId === "tokyo-shibuya-sky" || venueId === "mexico-city-roma-plaza" ? "bistro" : "chrome"],
    [18, 15, "ottoman"],
    [31, 15, "pouf"]
  ];
  for (const [mx, my, seat] of mixSpots) {
    if (!blocked.has(tileKey(mx, my)) && isClearFloor(mx, my) && tileMap.get(tileKey(mx, my)) !== "dancefloor") {
      addProp({ id: "mix-" + mx + "-" + my, kind: "lounge", x: mx, y: my, sittable: true, facing: "N", seat });
    }
  }

  addExtraStageSeating(venueId, props, blocked, tileMap, isClearFloor);
  addSocialDancefloorSeating(venueId, props, blocked, tileMap, isClearFloor);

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

  // 45-degree isometric furniture rule: venue furniture may only face the four
  // wall-aligned isometric directions (N / E / S / W world axes, which project as the
  // 45-degree diagonals of the isometric floor grid). Diagonal facings (NE / NW / SE / SW)
  // rotate a piece 45 degrees off the grid, so it renders straight-on with horizontal and
  // vertical screen edges. Snap every diagonal facing to the nearest grid-aligned facing.
  snapVenueFurnitureToIsometricFacings(props);

  // Keep the backstage corridor (left exit stairs <-> DJ booth <-> right entry stairs) + exit floor tile walkable
  // even if a venue prop landed there
  for (let x = stageExitSpot.x; x <= STAGE_X1 + 1; x++) blocked.delete(tileKey(x, 1));
  blocked.delete(tileKey(stageExitFloorSpot.x, stageExitFloorSpot.y));

  const walkableTiles = new Set<string>();
  for (const t of tiles) {
    const k = tileKey(t.x, t.y);
    if (!blocked.has(k)) walkableTiles.add(k);
  }

  const spawn = venueId === "las-vegas-strip" ? { x: 24, y: 9 } : { x: 24, y: 10 };
  const npcs = buildVenueNpcs(venueId);

  return {
    tiles,
    walkableTiles,
    spawn,
    props,
    npcs,
    doorTile: { x: 0, y: 11 },
    outdoor: isOutdoor,
    stageSpot,
    queueSpots,
    stageExitSpot,
    stageExitFloorSpot,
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
    "tokyo-shibuya-sky": {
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
    "mexico-city-roma-plaza": {
      names: ["Mateo", "Sofía", "Diego", "Valentina"],
      lines: [
        ["¡Bienvenidos a la azotea de la Roma! Papel picado overhead and the CDMX skyline glowing.", "Hop in the stage queue — the rooftop crowd is ready for your set!"],
        ["Next up on the Escenario Central — bringing cumbia electrónica and live horns!", "Everyone gets 30 seconds on the rooftop deck, so make it count."],
        ["Hay lugar en el sofá de la terraza — come sit with a view of the stage!", "The talavera fountain and bougainvillea look beautiful tonight."],
        ["Noches de Roma are the best in Mexico City. ¿Qué vas a tocar?"]
      ],
      skin: ["#c98b5b", "#d89b6a", "#b57445", "#e6b896"],
      hair: ["slick", "long", "fade", "wavy"],
      hairCol: ["#18181b", "#291810", "#1c1917", "#3b2314"],
      tops: ["#c2410c", "#14b8a6", "#facc15", "#db2777"],
      hats: ["none", "none", "fedora", "cap"]
    },
    "seoul-hongdae-night": {
      names: ["Minjun", "Sora", "Jiho", "Hana"],
      lines: [
        ["Welcome to Hongdae Aurora Club — modern hanok eaves & K-club bass!", "Step into the stage queue and take over the Seoul deck!"],
        ["Next up under the violet LED arches! Dropping K-pop & hip-hop heat.", "Everyone gets 30 seconds on deck — bring your best track!"],
        ["Chill on the terraced velvet VIP booths by the hanji floor lanterns!", "Seoul nightlife energy goes nonstop till sunrise."],
        ["Best courtyard K-club in Hongdae! What's on your playlist tonight?"]
      ],
      skin: ["#f8dcc6", "#fde2cf", "#f0c8ac", "#f5d5be"],
      hair: ["fade", "long", "slick", "ponytail"],
      hairCol: ["#18181b", "#27272a", "#1c1917", "#3b1d14"],
      tops: ["#d946ef", "#38bdf8", "#1e1b4b", "#f43f5e"],
      hats: ["cap", "none", "beanie", "none"]
    },
    "sydney-harbour-deck": {
      names: ["Liam", "Chloe", "Taj", "Isla"],
      lines: [
        ["Sunset over Sydney Harbour — jump in the stage queue and spin a track!", "Bondi breeze + harbour bass hits different tonight."],
        ["Next up on the Harbour Deck! Drop a 👍 when the synth kicks in.", "Love the white sail canopies glowing along the bay."],
        ["Grab a cabana or coastal lounger facing the stage!", "Golden timber deck right on the water — unbeatable vibe."],
        ["Live on the bay all night! What's your go-to sunset anthem?"]
      ],
      skin: ["#f5d0b5", "#e6b896", "#c98b5b", "#fde2cf"],
      hair: ["fade", "ponytail", "fade", "long"],
      hairCol: ["#d97706", "#b45309", "#18181b", "#78350f"],
      tops: ["#38bdf8", "#fbbf24", "#0d9488", "#f472b6"],
      hats: ["bucket-hat", "none", "cap", "none"]
    },
    "london-soho-arches": {
      names: ["Callum", "Maya", "Devon", "Sienna"],
      lines: [
        ["East End brick arches make the sound system rumble — hop in the queue!", "Soho late-night sessions go till sunrise."],
        ["Next up under the railway arches! Bringing UK garage & deep grooves.", "Check out the vintage red booth by the stage!"],
        ["Pull up a bistro chair or plaid booth — best acoustics in London.", "Love the iron trusses and glowing Soho neon overhead."],
        ["Proper London sound system tonight. What's next on deck?"]
      ],
      skin: ["#f5d0b5", "#9c6343", "#6b3e26", "#fde2cf"],
      hair: ["fade", "afro", "slick", "ponytail"],
      hairCol: ["#18181b", "#1c1917", "#27272a", "#5c3317"],
      tops: ["#ef4444", "#f59e0b", "#1e293b", "#a855f7"],
      hats: ["beanie", "none", "cap", "fedora"]
    },
    "iceland-aurora-lagoon": {
      names: ["Soren", "Freja", "Bjorn", "Katla"],
      lines: [
        ["Norðurljós overhead and steaming geothermal water — jump in the queue!", "Reykjavík electronic nights under the Northern Lights!"],
        ["Spinning ambient & melodic techno by the basalt lagoon next!", "Watch the green and violet aurora ribbons dance above the stage."],
        ["Warm up on the Nordic knit sofas or heated lagoon cabanas!", "Milky-blue hot spring steam + live DJ set = pure magic."],
        ["Best geothermal music club in the North Atlantic!"]
      ],
      skin: ["#fde2cf", "#f5d0b5", "#fde2cf", "#f1c7a6"],
      hair: ["slick", "long", "fade", "ponytail"],
      hairCol: ["#eab308", "#fde68a", "#92400e", "#d97706"],
      tops: ["#34d399", "#a855f7", "#38bdf8", "#e2e8f0"],
      hats: ["beanie", "none", "beanie", "none"]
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


/** Substantially more stage-focused seating: extra lounge clusters, VIP rows, side arcs & back-terrace areas. */
type ExtraSeat = NonNullable<VenueProp["seat"]>;
type ExtraCluster =
  | { t: "multi"; x: number; y: number; n: 2 | 3; seat: "couch" | "booth" | "cabana"; table?: VenueProp["table"] }
  | { t: "single"; x: number; y: number; seat: ExtraSeat };

const EXTRA_DECOR: Partial<Record<string, [number, number][]>> = {
  // Visual-only archetype furniture / landmarks (not layout props) that new seats must not overlap.
  rooftop: [
    [8.5, 43.5], [10, 44.2], [39.5, 44], [41, 43.4], [4, 30], [4, 33], [46, 32], [46, 35], [14, 46.5], [35, 46.5],
    [6.5, 45.5], [43.5, 45.5], [3, 26], [47, 28], [12.5, 44], [9.2, 42.2], [8.4, 42.2], [10, 42.2], [40.2, 42.2],
    [39.4, 42.2], [41, 42.2], [40.5, 2], [3.2, 2.4]
  ],
  beach: [
    [14, 20], [20, 23], [29, 23], [35, 20], [12, 29], [37, 29], [18, 33], [31, 33],
    [8, 24], [41.5, 25], [9, 36], [40, 36], [16, 38], [24.5, 40], [33, 38], [43, 17], [41.5, 9.5],
    [6, 8], [44, 40], [5, 42], [36, 43], [12, 44], [43, 31], [6, 16], [33, 42.5], [1.2, 12]
  ],
  bangkok: [
    [8, 30], [41, 31], [8, 40], [41, 40], [24.5, 43], [14, 33], [17, 33.5], [32, 33.5], [35, 33], [15, 37], [34, 37],
    [3, 8], [46, 8], [3, 34], [46.5, 35], [20, 48], [30, 48], [12.5, 12], [37.5, 15]
  ],
  sydney: [
    [10, 34], [39, 34], [24.5, 41], [9, 37], [11.5, 37.5], [38, 37.5], [40.5, 37], [22, 44], [27, 44],
    [4, 12], [45.5, 12], [4, 26], [45.5, 26], [4, 42], [45.5, 42], [17, 47.5], [32, 47.5], [15.5, 9.5], [34.5, 9.5], [15.5, 16.5]
  ],
  underground: [
    [12, 30], [37, 30], [14, 38], [35, 38], [24.5, 43], [8, 24], [42, 36], [46.5, 6.5], [46.5, 8], [42.5, 49.2],
    [7.5, 0], [5.2, 1.6], [10, 12], [39, 12], [10, 28], [39, 28], [24.5, 22], [15.5, 10.5], [34.5, 10.5], [15.5, 18.5], [34.5, 18.5], [17.5, 6.5]
  ],
  "mexico-city-roma-plaza": [[40.5, 21.5], [3.2, 2.4], [2.2, 33.5]],
  "las-vegas-strip": [[17.5, 6.5], [31.5, 6.5], [17.5, 16.5], [31.5, 16.5]],
  "seoul-hongdae-night": [[15.2, 10.2], [34.5, 10.2]],
  "rio-carnival": [],
  "iceland-aurora-lagoon": []
};

function extraDecorKey(venueId: string): string {
  if (venueId === "tokyo-shibuya-sky" || venueId === "nyc-boroughs") return "rooftop";
  if (venueId === "ibiza-superclub" || venueId === "miami-wynwood") return "beach";
  if (venueId === "berlin-underground" || venueId === "london-soho-arches") return "underground";
  if (venueId === "bangkok-nightlife") return "bangkok";
  if (venueId === "sydney-harbour-deck") return "sydney";
  return venueId;
}

function extraClustersFor(venueId: string): ExtraCluster[] {
  const M = (x: number, y: number, n: 2 | 3, seat: "couch" | "booth" | "cabana", table?: VenueProp["table"]): ExtraCluster => ({ t: "multi", x, y, n, seat, table });
  const S = (x: number, y: number, seat: ExtraSeat): ExtraCluster => ({ t: "single", x, y, seat });
  switch (venueId) {
    case "mexico-city-roma-plaza":
      return [
        M(9, 31, 3, "couch", "teak"), M(19, 35, 3, "couch", "marble"), M(28, 35, 3, "couch", "teak"), M(38, 31, 3, "couch", "marble"),
        M(10, 38, 3, "couch", "marble"), M(37, 38, 3, "couch", "teak"), M(19, 42, 3, "couch", "teak"), M(28, 42, 3, "couch", "marble"),
        S(16, 35, "bistro"), S(33, 35, "chrome"), S(16, 39, "ottoman"), S(33, 39, "pouf"), S(24, 39, "pouf"),
        S(24, 32, "ottoman"), S(13, 35, "chrome"), S(36, 35, "bistro"), S(9, 42, "bistro"), S(40, 42, "chrome"), S(24, 45, "pouf"), S(25, 45, "ottoman"), S(20, 45, "bistro"), S(29, 45, "chrome")
      ];
    case "tokyo-shibuya-sky":
      return [
        M(9, 31, 3, "couch", "wood"), M(19, 34, 3, "couch", "wood"), M(28, 34, 3, "couch", "wood"), M(38, 31, 3, "couch", "wood"),
        M(10, 38, 3, "couch", "wood"), M(37, 38, 3, "couch", "wood"),
        S(16, 34, "bistro"), S(33, 34, "chrome"), S(24, 37, "pouf"), S(16, 38, "ottoman"), S(33, 38, "pouf"),
        S(24, 31, "ottoman"), S(13, 34, "chrome"), S(36, 34, "bistro")
      ];
    case "nyc-boroughs":
      return [
        M(9, 32, 3, "booth", "wood"), M(19, 34, 3, "booth", "wood"), M(28, 34, 3, "booth", "wood"), M(38, 32, 3, "booth", "wood"),
        M(10, 38, 3, "booth", "wood"), M(37, 38, 3, "booth", "wood"),
        S(16, 34, "bistro"), S(33, 34, "chrome"), S(24, 37, "pouf"), S(16, 38, "ottoman"), S(33, 38, "chrome"),
        S(24, 31, "ottoman"), S(13, 34, "bistro"), S(36, 34, "bistro")
      ];
    case "ibiza-superclub":
    case "miami-wynwood": {
      const tb = venueId === "ibiza-superclub" ? "marble" : "glass";
      return [
        M(4, 32, 2, "cabana", tb as VenueProp["table"]), M(44, 34, 2, "cabana", tb as VenueProp["table"]),
        M(4, 39, 2, "cabana", tb as VenueProp["table"]), M(44, 40, 2, "cabana", tb as VenueProp["table"]),
        M(21, 36, 2, "cabana", tb as VenueProp["table"]), M(27, 36, 2, "cabana", tb as VenueProp["table"]),
        S(15, 36, "lounger"), S(34, 36, "lounger"), S(21, 41, "lounger"), S(28, 41, "lounger"),
        S(17, 36, "lounger"), S(32, 36, "lounger"), S(24, 41, "lounger"), S(25, 41, "lounger"),
        S(13, 40, "lounger"), S(36, 40, "lounger"), S(10, 29, "lounger"), S(40, 29, "lounger"),
        S(20, 29, "lounger"), S(29, 29, "lounger"), S(24, 30, "pouf"), S(25, 30, "ottoman")
      ];
    }
    case "bangkok-nightlife":
      return [
        M(19, 33, 3, "couch", "teak"), M(28, 33, 3, "couch", "teak"), M(19, 39, 3, "couch", "teak"), M(28, 39, 3, "couch", "teak"),
        M(11, 35, 2, "cabana", "teak"), M(37, 35, 2, "cabana", "teak"),
        S(15, 30, "lounger"), S(34, 30, "lounger"), S(20, 30, "lounger"), S(29, 30, "lounger"),
        S(16, 36, "lounger"), S(33, 36, "lounger"), S(24, 36, "pouf"), S(25, 36, "ottoman"),
        S(13, 43, "lounger"), S(36, 43, "lounger"), S(19, 44, "lounger"), S(30, 44, "lounger")
      ];
    case "sydney-harbour-deck":
      return [
        M(18, 33, 2, "cabana", "teak"), M(29, 33, 2, "cabana", "teak"), M(18, 38, 2, "cabana", "teak"), M(29, 38, 2, "cabana", "teak"),
        M(5, 31, 2, "cabana", "teak"), M(34, 30, 2, "cabana", "teak"),
        S(24, 33, "lounger"), S(25, 33, "lounger"), S(15, 33, "lounger"), S(33, 34, "lounger"),
        S(24, 38, "pouf"), S(25, 38, "ottoman"), S(14, 40, "lounger"), S(34, 40, "lounger"),
        S(16, 41, "chrome"), S(32, 41, "chrome"), S(6, 36, "lounger"), S(5, 40, "lounger")
      ];
    case "berlin-underground":
    case "london-soho-arches": {
      const tb: VenueProp["table"] = venueId === "berlin-underground" ? "glass" : "wood";
      return [
        M(19, 34, 3, "booth", tb), M(28, 34, 3, "booth", tb), M(9, 34, 3, "booth", tb), M(38, 34, 3, "booth", tb),
        M(20, 40, 3, "booth", tb), M(27, 40, 3, "booth", tb),
        S(16, 34, "ottoman"), S(33, 34, "ottoman"), S(24, 37, "pouf"), S(16, 40, "chrome"), S(33, 40, "bistro"),
        S(24, 31, "ottoman"), S(13, 31, "bistro"), S(36, 31, "chrome")
      ];
    }
    case "rio-carnival":
      return [
        M(5, 36, 2, "cabana", "teak"), M(43, 36, 2, "cabana", "teak"), M(20, 38, 2, "cabana", "teak"), M(28, 38, 2, "cabana", "teak"),
        M(10, 31, 2, "cabana", "teak"), M(38, 31, 2, "cabana", "teak"),
        S(16, 31, "lounger"), S(33, 31, "lounger"), S(20, 31, "lounger"), S(29, 31, "lounger"),
        S(24, 35, "pouf"), S(25, 35, "ottoman"), S(15, 38, "lounger"), S(34, 38, "lounger"),
        S(18, 41, "lounger"), S(23, 41, "lounger"), S(26, 41, "lounger"), S(31, 41, "lounger"), S(10, 40, "lounger"), S(39, 40, "lounger")
      ];
    case "las-vegas-strip":
      return [
        M(9, 32, 2, "cabana", "marble"), M(39, 32, 2, "cabana", "marble"), M(19, 34, 2, "cabana", "marble"), M(29, 34, 2, "cabana", "marble"),
        M(9, 39, 2, "cabana", "marble"), M(39, 39, 2, "cabana", "marble"), M(19, 40, 2, "cabana", "marble"), M(29, 40, 2, "cabana", "marble"),
        S(15, 34, "lounger"), S(34, 34, "lounger"), S(24, 34, "lounger"), S(25, 34, "lounger"),
        S(15, 40, "chrome"), S(34, 40, "chrome"), S(24, 37, "ottoman"), S(25, 37, "pouf"),
        S(16, 31, "lounger"), S(33, 31, "lounger"), S(20, 44, "lounger"), S(29, 44, "lounger")
      ];
    case "seoul-hongdae-night":
      return [
        M(9, 32, 3, "booth", "glass"), M(19, 33, 3, "booth", "glass"), M(28, 33, 3, "booth", "glass"), M(38, 32, 3, "booth", "glass"),
        M(10, 38, 3, "booth", "glass"), M(37, 38, 3, "booth", "glass"),
        S(16, 33, "chrome"), S(33, 33, "chrome"), S(24, 36, "ottoman"), S(25, 36, "pouf"),
        S(16, 39, "ottoman"), S(33, 39, "pouf"), S(24, 43, "chrome"), S(25, 43, "chrome")
      ];
    default: // iceland-aurora-lagoon
      return [
        M(9, 32, 2, "cabana", "wood"), M(39, 32, 2, "cabana", "wood"), M(19, 33, 3, "couch", "wood"), M(28, 33, 3, "couch", "wood"),
        M(10, 38, 2, "cabana", "wood"), M(38, 38, 2, "cabana", "wood"),
        S(15, 33, "lounger"), S(34, 33, "lounger"), S(24, 36, "pouf"), S(25, 36, "ottoman"),
        S(16, 39, "pouf"), S(33, 39, "ottoman"), S(24, 43, "lounger"), S(25, 43, "lounger")
      ];
  }
}

function stageFacing(cx: number, cy: number): Direction8 {
  const dx = 24.5 - cx;
  const dy = 2 - cy;
  const ang = Math.atan2(dx, -dy); // 0 = straight toward stage (north)
  const deg = (ang * 180) / Math.PI;
  if (deg > 60) return "E";
  if (deg > 20) return "NE";
  if (deg < -60) return "W";
  if (deg < -20) return "NW";
  return "N";
}

function addExtraStageSeating(
  venueId: string,
  props: VenueProp[],
  blocked: Set<string>,
  tileMap: Map<string, TileKind>,
  isClearFloor: (x: number, y: number) => boolean
) {
  const occupied = new Set<string>();
  for (const p of props) occupied.add(tileKey(p.x, p.y));
  const reserved: [number, number][] = [];
  for (const d of EXTRA_DECOR[extraDecorKey(venueId)] ?? []) {
    // reserve a small footprint around each decorative piece
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) reserved.push([Math.round(d[0]) + ox, Math.round(d[1]) + oy]);
  }
  if (venueId === "mexico-city-roma-plaza") {
    for (let z = 7; z <= 28; z++) { reserved.push([5.5, z], [43.5, z]); }
  }
  const reservedSet = new Set(reserved.map(([x, y]) => tileKey(Math.round(x), Math.round(y))));
  // Keep stage access, queue, exits, door & spawn approaches open
  const keepOpen = (x: number, y: number) =>
    (x >= 16 && x <= 33 && y <= 6) || (x <= 2 && y >= 8 && y <= 14) || (Math.abs(x - 24) <= 1 && y >= 8 && y <= 11) ||
    (x >= 31 && x <= 33 && y <= 8) || (x >= 17 && x <= 19 && y <= 4);

  const clusters = extraClustersFor(venueId);
  const newTiles: [number, number][] = [];
  let idx = 0;
  for (const c of clusters) {
    const tiles: [number, number][] = [];
    if (c.t === "multi") {
      for (let i = 0; i < c.n; i++) tiles.push([c.x + i, c.y]);
    } else tiles.push([c.x, c.y]);
    const table: [number, number] | null = c.t === "multi" && c.table ? [c.x + (c.n === 3 ? 1 : 0), c.y - 1] : null;
    const all = table ? [...tiles, table] : tiles;
    let ok = true;
    for (const [x, y] of all) {
      if (x < 2 || x > 47 || y < 7 || y > 45) ok = false;
      if (!isClearFloor(x, y) || blocked.has(tileKey(x, y)) || occupied.has(tileKey(x, y))) ok = false;
      if (tileMap.get(tileKey(x, y)) === "dancefloor") ok = false;
      if (reservedSet.has(tileKey(x, y)) || keepOpen(x, y)) ok = false;
      // 2-tile walking aisle: no existing/new obstacle within chebyshev distance 2 (except own cluster)
      for (let ox = -2; ox <= 2 && ok; ox++) for (let oy = -2; oy <= 2; oy++) {
        const k = tileKey(x + ox, y + oy);
        if (all.some(([ax, ay]) => ax === x + ox && ay === y + oy)) continue;
        if (occupied.has(k)) ok = false;
      }
    }
    if (!ok) {
      continue;
    }
    const cx = tiles.reduce((s, t) => s + t[0], 0) / tiles.length;
    const facing = stageFacing(cx, c.y);
    const gid = "extra-" + venueId + "-" + idx++;
    if (c.t === "multi") {
      addMultiSeat(props, blocked, gid, tiles, facing, c.seat);
      if (table) {
        props.push({ id: gid + "-tbl", kind: "table", x: table[0], y: table[1], table: c.table });
        blocked.add(tileKey(table[0], table[1]));
      }
    } else {
      props.push({ id: gid, kind: "lounge", x: c.x, y: c.y, sittable: true, facing, seat: c.seat });
      blocked.add(tileKey(c.x, c.y));
    }
    for (const [x, y] of all) { occupied.add(tileKey(x, y)); newTiles.push([x, y]); }
  }
}


// ── v15: dancefloor-facing social seating — table+chair sets, VIP booth-table groups, conversation lounges ──
type SocialStyle = {
  booth: "couch" | "booth" | "cabana";
  chair: ExtraSeat;
  chair2: ExtraSeat;
  soft: ExtraSeat;
  table: NonNullable<VenueProp["table"]>;
};
function socialStyleFor(venueId: string): SocialStyle {
  switch (venueId) {
    case "mexico-city-roma-plaza": return { booth: "couch", chair: "bistro", chair2: "chrome", soft: "pouf", table: "teak" };
    case "tokyo-shibuya-sky": return { booth: "couch", chair: "bistro", chair2: "chrome", soft: "ottoman", table: "wood" };
    case "nyc-boroughs": return { booth: "booth", chair: "bistro", chair2: "chrome", soft: "ottoman", table: "wood" };
    case "ibiza-superclub": return { booth: "cabana", chair: "lounger", chair2: "chrome", soft: "pouf", table: "marble" };
    case "miami-wynwood": return { booth: "cabana", chair: "lounger", chair2: "chrome", soft: "pouf", table: "glass" };
    case "rio-carnival": return { booth: "cabana", chair: "lounger", chair2: "bistro", soft: "pouf", table: "teak" };
    case "bangkok-nightlife": return { booth: "couch", chair: "lounger", chair2: "bistro", soft: "pouf", table: "teak" };
    case "sydney-harbour-deck": return { booth: "cabana", chair: "lounger", chair2: "chrome", soft: "ottoman", table: "teak" };
    case "berlin-underground": return { booth: "booth", chair: "chrome", chair2: "bistro", soft: "ottoman", table: "glass" };
    case "london-soho-arches": return { booth: "booth", chair: "bistro", chair2: "chrome", soft: "ottoman", table: "wood" };
    case "las-vegas-strip": return { booth: "cabana", chair: "lounger", chair2: "chrome", soft: "ottoman", table: "marble" };
    case "seoul-hongdae-night": return { booth: "booth", chair: "chrome", chair2: "bistro", soft: "pouf", table: "glass" };
    default: return { booth: "couch", chair: "lounger", chair2: "chrome", soft: "pouf", table: "wood" };
  }
}

const SOCIAL_DIRS8: Direction8[] = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];
/** 8-way direction from tile (x, y) toward a target point. */
function dirToward(x: number, y: number, tx: number, ty: number): Direction8 {
  const dx = tx - x;
  const dy = ty - y;
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return "N";
  let a = Math.atan2(dy, dx); // 0 = east, clockwise because grid y grows downward
  if (a < 0) a += Math.PI * 2;
  return SOCIAL_DIRS8[Math.round(a / (Math.PI / 4)) % 8];
}

type SocialPiece =
  | { k: "seat"; x: number; y: number; seat: ExtraSeat; facing: Direction8 }
  | { k: "multi"; tiles: [number, number][]; seat: "couch" | "booth" | "cabana"; facing: Direction8 }
  | { k: "table"; x: number; y: number };
type SocialKind = "vip" | "convo" | "table" | "row";

function socialPieceTiles(p: SocialPiece): [number, number][] {
  return p.k === "multi" ? p.tiles : [[p.x, p.y]];
}

function addSocialDancefloorSeating(
  venueId: string,
  props: VenueProp[],
  blocked: Set<string>,
  tileMap: Map<string, TileKind>,
  isClearFloor: (x: number, y: number) => boolean
) {
  // Dancefloor centre for this venue
  let sx = 0, sy = 0, n = 0;
  for (const [k, kind] of tileMap) {
    if (kind !== "dancefloor") continue;
    const [x, y] = k.split(",").map(Number);
    sx += x; sy += y; n++;
  }
  const dcx = n ? sx / n : 24.5;
  const dcy = n ? sy / n : 10;

  const st = socialStyleFor(venueId);
  const occupied = new Set<string>();
  for (const p of props) occupied.add(tileKey(p.x, p.y));
  const reservedSet = new Set<string>();
  for (const d of EXTRA_DECOR[extraDecorKey(venueId)] ?? []) {
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) reservedSet.add(tileKey(Math.round(d[0]) + ox, Math.round(d[1]) + oy));
  }
  if (venueId === "mexico-city-roma-plaza") {
    for (let z = 7; z <= 28; z++) for (const rx of [5, 6, 43, 44]) reservedSet.add(tileKey(rx, z));
  }
  const keepOpen = (x: number, y: number) =>
    (x >= 16 && x <= 33 && y <= 6) || (x <= 2 && y >= 8 && y <= 14) || (Math.abs(x - 24) <= 1 && y >= 8 && y <= 11) ||
    (x >= 31 && x <= 33 && y <= 8) || (x >= 17 && x <= 19 && y <= 4);

  const baseFree = (x: number, y: number) => {
    if (x < 4 || x > 45 || y < 14 || y > 44) return false;
    if (!isClearFloor(x, y) || blocked.has(tileKey(x, y)) || occupied.has(tileKey(x, y))) return false;
    if (tileMap.get(tileKey(x, y)) === "dancefloor") return false;
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) if (tileMap.get(tileKey(x + ox, y + oy)) === "dancefloor") return false;
    if (reservedSet.has(tileKey(x, y)) || keepOpen(x, y)) return false;
    return true;
  };
  // Smooth walking aisles: every new piece keeps a 1-tile gap from any other furniture group,
  // and new groups keep a 2-tile gap from each other where possible (handled by callers).
  const clearOfOthers = (x: number, y: number, own: Set<string>, gap: number) => {
    for (let ox = -gap; ox <= gap; ox++) for (let oy = -gap; oy <= gap; oy++) {
      if (!ox && !oy) continue;
      const k = tileKey(x + ox, y + oy);
      if (own.has(k)) continue;
      if (occupied.has(k)) return false;
    }
    return true;
  };

  const placed: Record<SocialKind, number> = { vip: 0, convo: 0, table: 0, row: 0 };
  const centers: Record<SocialKind, [number, number][]> = { vip: [], convo: [], table: [], row: [] };
  const standingZones: [number, number][] = [];
  let gidN = 0;

  type Built = { pieces: SocialPiece[]; standing: [number, number][]; minChairs?: number };

  const buildVip = (x: number, y: number): Built => {
    const pieces: SocialPiece[] = [];
    const tx = dcx - x - 0.5, ty = dcy - y;
    if (Math.abs(tx) > Math.abs(ty)) {
      // dancefloor left/right: tables stacked vertically, long booth on the far side, booths on both ends (U)
      const s = tx > 0 ? 1 : -1;
      pieces.push({ k: "table", x, y }, { k: "table", x, y: y + 1 });
      pieces.push({ k: "multi", tiles: [[x - 2 * s, y - 1], [x - 2 * s, y], [x - 2 * s, y + 1], [x - 2 * s, y + 2]], seat: st.booth, facing: s > 0 ? "E" : "W" });
      pieces.push({ k: "multi", tiles: [[x - s, y - 2], [x, y - 2]], seat: st.booth, facing: "S" });
      pieces.push({ k: "multi", tiles: [[x - s, y + 3], [x, y + 3]], seat: st.booth, facing: "N" });
    } else {
      // dancefloor above: open north side, long booth behind (south), booths on both ends (U)
      pieces.push({ k: "table", x, y }, { k: "table", x: x + 1, y });
      pieces.push({ k: "multi", tiles: [[x - 1, y + 2], [x, y + 2], [x + 1, y + 2], [x + 2, y + 2]], seat: st.booth, facing: "N" });
      pieces.push({ k: "multi", tiles: [[x - 2, y], [x - 2, y + 1]], seat: st.booth, facing: "E" });
      pieces.push({ k: "multi", tiles: [[x + 3, y], [x + 3, y + 1]], seat: st.booth, facing: "W" });
    }
    return { pieces, standing: [] };
  };

  const buildConvo = (x: number, y: number): Built => {
    // Two facing 3-seat sofas around an open 3x3 standing mingle floor, with poufs/ottomans & chairs at the ends
    const pieces: SocialPiece[] = [];
    pieces.push({ k: "multi", tiles: [[x - 1, y - 2], [x, y - 2], [x + 1, y - 2]], seat: st.booth, facing: "S" });
    pieces.push({ k: "multi", tiles: [[x - 1, y + 2], [x, y + 2], [x + 1, y + 2]], seat: st.booth, facing: "N" });
    pieces.push({ k: "seat", x: x - 3, y, seat: st.soft, facing: "E" });
    pieces.push({ k: "seat", x: x + 3, y, seat: st.soft === "pouf" ? "ottoman" : "pouf", facing: "W" });
    const standing: [number, number][] = [];
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) standing.push([x + ox, y + oy]);
    return { pieces, standing };
  };

  const buildTable = (x: number, y: number): Built => {
    const pieces: SocialPiece[] = [{ k: "table", x, y }];
    const cand: [number, number][] = [[x, y + 1], [x - 1, y], [x + 1, y], [x, y - 1]];
    cand.forEach(([cx, cy], i) => {
      pieces.push({ k: "seat", x: cx, y: cy, seat: i % 2 === 0 ? st.chair : st.chair2, facing: dirToward(cx, cy, x, y) });
    });
    return { pieces, standing: [], minChairs: 3 };
  };

  const buildRow = (x: number, y: number): Built => {
    const f = dirToward(x + 1, y, dcx, dcy);
    if (f === "E" || f === "W") {
      return { pieces: [{ k: "multi", tiles: [[x, y], [x, y + 1], [x, y + 2]], seat: st.booth, facing: f }], standing: [] };
    }
    return { pieces: [{ k: "multi", tiles: [[x, y], [x + 1, y], [x + 2, y]], seat: st.booth, facing: dirToward(x + 1, y, dcx, dcy) }], standing: [] };
  };

  const commit = (kind: SocialKind, pieces: SocialPiece[], standing: [number, number][], cx: number, cy: number) => {
    const gid = "social-" + kind + "-" + venueId + "-" + gidN++;
    let pi = 0;
    for (const p of pieces) {
      if (p.k === "table") {
        props.push({ id: gid + "-t" + pi, kind: "table", x: p.x, y: p.y, table: st.table });
        blocked.add(tileKey(p.x, p.y));
      } else if (p.k === "multi") {
        addMultiSeat(props, blocked, gid + "-m" + pi, p.tiles, p.facing, p.seat);
      } else {
        props.push({ id: gid + "-s" + pi, kind: "lounge", x: p.x, y: p.y, sittable: true, facing: p.facing, seat: p.seat });
        blocked.add(tileKey(p.x, p.y));
      }
      for (const [x, y] of socialPieceTiles(p)) occupied.add(tileKey(x, y));
      pi++;
    }
    for (const [x, y] of standing) { standingZones.push([x, y]); occupied.add(tileKey(x, y)); }
    placed[kind]++;
    centers[kind].push([cx, cy]);
  };

  const fits = (pieces: SocialPiece[], standing: [number, number][], gap: number) => {
    const own = new Set<string>();
    let cnt = 0;
    for (const p of pieces) for (const t of socialPieceTiles(p)) { own.add(tileKey(t[0], t[1])); cnt++; }
    if (cnt !== own.size) return false;
    for (const p of pieces) for (const [x, y] of socialPieceTiles(p)) {
      if (!baseFree(x, y) || !clearOfOthers(x, y, own, gap)) return false;
    }
    for (const [x, y] of standing) {
      if (x < 1 || x > 48 || y < 6 || y > 48) return false;
      if (!isClearFloor(x, y) || blocked.has(tileKey(x, y)) || occupied.has(tileKey(x, y)) || own.has(tileKey(x, y))) return false;
      if (tileMap.get(tileKey(x, y)) === "dancefloor") return false;
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) if (tileMap.get(tileKey(x + ox, y + oy)) === "dancefloor") return false;
    }
    return true;
  };

  const allAnchors: [number, number][] = [];
  for (let y = 7; y <= 46; y++) for (let x = 2; x <= 47; x++) allAnchors.push([x, y]);

  const tryKind = (kind: SocialKind, limit: number, gap: number, minSep: number) => {
    const builder = kind === "vip" ? buildVip : kind === "convo" ? buildConvo : kind === "table" ? buildTable : buildRow;
    while (placed[kind] < limit) {
      let best: { score: number; pieces: SocialPiece[]; standing: [number, number][]; x: number; y: number } | null = null;
      for (const [x, y] of allAnchors) {
        let { pieces, standing } = builder(x, y);
        if (kind === "table") {
          const table = pieces[0];
          const kept: SocialPiece[] = [table];
          for (const c of pieces.slice(1)) if (fits([...kept, c], [], gap)) kept.push(c);
          if (kept.length < 4) continue; // table + at least 3 chairs
          pieces = kept;
        } else if (!fits(pieces, standing, gap)) continue;
        // spread groups of the same kind apart, and keep different social kinds from crowding
        let sep = 99;
        for (const k of Object.keys(centers) as SocialKind[]) for (const [ox, oy] of centers[k]) {
          sep = Math.min(sep, Math.hypot(ox - x, oy - y) * (k === kind ? 1 : 0.7));
        }
        if (sep < minSep) continue;
        // Prefer visible mid-floor social zones around the dancefloor & wings (y 14..38, x 5..44) while spreading evenly
        const midY = 1 - Math.min(1, Math.abs(y - 26) / 20);
        const midX = 1 - Math.min(1, Math.abs(x - dcx) / 26);
        const score = Math.min(sep, 15) * 1.1 + midY * 6.0 + midX * 1.5;
        if (!best || score > best.score) best = { score, pieces, standing, x, y };
      }
      if (!best) break;
      commit(kind, best.pieces, best.standing, best.x, best.y);
    }
  };

  for (const gap of [1]) {
    tryKind("convo", 2, gap, 7);
    tryKind("vip", 2, gap, 7);
    tryKind("vip", 3, gap, 6);
    tryKind("convo", 3, gap, 6);
    tryKind("table", 6, gap, 5);
  }
  // Top up with extra dancefloor-facing sofa rows until the venue reaches a lively seat count.
  const seatCount = () => props.filter((p) => p.sittable).length;
  for (const target of [86]) {
    let guard = 0;
    while (seatCount() < target && guard++ < 12) {
      const before = placed.row;
      tryKind("row", placed.row + 1, 1, 5);
      if (placed.row === before) break;
    }
  }

  // Turn every existing perimeter / terrace / side-wing seat toward the dancefloor centre.
  // Keep multi-seat horizontal sofas angled (NE/N/NW) so adjacent seats stay flush as one continuous sofa.
  for (const p of props) {
    if (!p.sittable) continue;
    if (p.id.startsWith("social-table-") || p.id.startsWith("social-vip-") || p.id.startsWith("social-convo-")) continue;
    const d = dirToward(p.x, p.y, dcx, dcy);
    if (p.multiSlot && p.multiSlot !== "single" && !p.id.startsWith("social-row-")) {
      // Clamp horizontal multi-seat groups to NE / N / NW so they face the dancefloor without breaking seams
      if (d === "E" || d === "SE") p.facing = "NE";
      else if (d === "W" || d === "SW") p.facing = "NW";
      else if (d === "S") p.facing = "N";
      else p.facing = d;
    } else {
      p.facing = d;
    }
  }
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
      for (const ft of getFurnitureFootprintTiles(furn.itemId, furn.x, furn.y, furn.rotation)) {
        blocked.add(tileKey(ft.x, ft.y));
      }
    }
  }

  const walkableTiles = new Set<string>();
  for (const t of tiles) {
    const k = tileKey(t.x, t.y);
    if (!blocked.has(k)) walkableTiles.add(k);
  }

  // Spawn on the default centre tile when it is open floor; otherwise the nearest walkable tile
  // (never inside furniture), preferring tiles away from the entrance door.
  const defaultSpawn = { x: 4, y: 4 };
  let spawn = defaultSpawn;
  if (!walkableTiles.has(tileKey(defaultSpawn.x, defaultSpawn.y))) {
    const door = { x: 0, y: 3 };
    let best: { x: number; y: number } | null = null;
    let bestScore = Infinity;
    for (const k of walkableTiles) {
      const [x, y] = k.split(",").map(Number);
      const d = Math.abs(x - defaultSpawn.x) + Math.abs(y - defaultSpawn.y);
      const nearDoor = Math.abs(x - door.x) + Math.abs(y - door.y) <= 1 ? 0.5 : 0;
      const score = d + nearDoor;
      if (score < bestScore) {
        bestScore = score;
        best = { x, y };
      }
    }
    if (best) spawn = best;
  }

  return {
    tiles,
    walkableTiles,
    spawn,
    props,
    npcs: [],
    deskPcTile,
    doorTile: { x: 0, y: 3 }
  };
}
