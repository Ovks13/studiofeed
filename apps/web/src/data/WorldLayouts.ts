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
  kind: "stage" | "speaker" | "lounge" | "palm" | "bar" | "desk-pc" | "lamp" | "plant" | "table" | "cabana" | "arcade" | "cooler" | "vinyl-shelf" | "lava-lamp" | "neon-art";
  /** Lounge seat style for venue seating (defaults to "booth"). */
  seat?: "chair" | "couch" | "booth" | "lounger" | "cabana" | "bistro" | "chrome" | "ottoman" | "pouf" | "bench";
  /** Multi-seat sofa/booth slot position so adjacent seats render as one continuous piece. */
  multiSlot?: "single" | "left" | "mid" | "right";
  /** Shared group id for multi-seat sofas/booths. */
  seatGroupId?: string;
  /** Table material theme. */
  table?: "wood" | "glass" | "marble" | "teak" | "cafe";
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
  /** Cardinal stage orientation ("S" | "E" | "N" | "W") when the venue has a stage. */
  stageFacing?: "S" | "E" | "N" | "W";
  /** Single-performer standing spot on the venue stage (behind DJ booth). */
  stageSpot?: { x: number; y: number; facing: Direction8 };
  /** Back-right entry stair tile leading onto the stage from queue spot #0. */
  stageEntrySpot?: { x: number; y: number; facing: Direction8 };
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
  seat: "couch" | "booth" | "cabana" | "bench"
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
    venueId === "seoul-hongdae-night" ||
    venueId === "the-hub";

  // 50x50 expansive public venue grid
  const W = 50;
  const H = 50;

  // Per-venue unique stage orientations & placements across the 50x50 grid (NO TWO VENUES ALIKE!)
  // "the-hub" is purely social (hasStage: false). All 13 city venues vary stageFacing ("S"|"E"|"N"|"W"),
  // wall/corner/island position, dancefloor geometry, and player spawn point while preserving every stage rule.
  type StageFacing = "S" | "E" | "N" | "W";
  interface StageSpec {
    hasStage: boolean;
    facing: StageFacing;
    x0: number;
    y0: number;
    spawnX: number;
    spawnY: number;
  }

  const STAGE_SPECS: Record<VenueId, StageSpec> = {
    "the-hub":                { hasStage: false, facing: "S", x0: 14, y0: 10, spawnX: 19, spawnY: 18 },
    "nyc-boroughs":           { hasStage: true,  facing: "E", x0: 3,  y0: 5,  spawnX: 14, spawnY: 13 },
    "tokyo-shibuya-sky":      { hasStage: true,  facing: "S", x0: 19, y0: 0,  spawnX: 24, spawnY: 13 },
    "mexico-city-roma-plaza": { hasStage: true,  facing: "S", x0: 29, y0: 1,  spawnX: 28, spawnY: 12 },
    "london-soho-arches":     { hasStage: true,  facing: "S", x0: 14, y0: 1,  spawnX: 23, spawnY: 12 },
    "berlin-underground":     { hasStage: true,  facing: "W", x0: 33, y0: 7,  spawnX: 25, spawnY: 11 },
    "ibiza-superclub":        { hasStage: true,  facing: "E", x0: 14, y0: 9,  spawnX: 24, spawnY: 15 },
    "miami-wynwood":          { hasStage: true,  facing: "N", x0: 16, y0: 21, spawnX: 22, spawnY: 16 },
    "bangkok-nightlife":      { hasStage: true,  facing: "E", x0: 6,  y0: 10, spawnX: 17, spawnY: 16 },
    "sydney-harbour-deck":    { hasStage: true,  facing: "W", x0: 32, y0: 6,  spawnX: 24, spawnY: 12 },
    "rio-carnival":           { hasStage: true,  facing: "N", x0: 23, y0: 21, spawnX: 27, spawnY: 15 },
    "las-vegas-strip":        { hasStage: true,  facing: "S", x0: 19, y0: 6,  spawnX: 21, spawnY: 15 },
    "seoul-hongdae-night":    { hasStage: true,  facing: "E", x0: 3,  y0: 13, spawnX: 15, spawnY: 19 },
    "iceland-aurora-lagoon":  { hasStage: true,  facing: "E", x0: 6,  y0: 8,  spawnX: 16, spawnY: 14 }
  };

  const spec = STAGE_SPECS[venueId];
  const hasStage = spec.hasStage;
  const sFacing = spec.facing;

  // Map local stage coordinates (u: 0..11 left->right, v: 0..4 back->front) to grid (x, y)
  // matching Three.js Y-rotation: S=0, E=+PI/2, N=PI, W=-PI/2.
  const stageLocalToGrid = (u: number, v: number): { x: number; y: number } => {
    if (sFacing === "S") return { x: spec.x0 + u, y: spec.y0 + v };
    if (sFacing === "E") return { x: spec.x0 + v, y: spec.y0 + 11 - u };
    if (sFacing === "N") return { x: spec.x0 + 11 - u, y: spec.y0 + 4 - v };
    return { x: spec.x0 + 4 - v, y: spec.y0 + u }; // "W"
  };

  const DIRS4: StageFacing[] = ["S", "E", "N", "W"];
  const rotLocalDir = (local: StageFacing): Direction8 => {
    const baseIdx = DIRS4.indexOf(sFacing);
    const offIdx = DIRS4.indexOf(local);
    return DIRS4[(baseIdx + offIdx) % 4];
  };

  const isHorizontalStage = sFacing === "S" || sFacing === "N";
  const STAGE_X0 = spec.x0;
  const STAGE_X1 = spec.x0 + (isHorizontalStage ? 11 : 4);
  const STAGE_Y0 = spec.y0;
  const STAGE_Y1 = spec.y0 + (isHorizontalStage ? 4 : 11);
  const stageBounds = { x0: STAGE_X0, x1: STAGE_X1, y0: STAGE_Y0, y1: STAGE_Y1, spawnX: spec.spawnX, spawnY: spec.spawnY };

  // ── 1. Bespoke 50x50 floor, dancefloor & water/sand/deck geometry per city (The Hub + 13 distinct layouts!) ──
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let kind: TileKind = "normal";

      if (hasStage && x >= STAGE_X0 && x <= STAGE_X1 && y >= STAGE_Y0 && y <= STAGE_Y1) {
        kind = "stage";
      } else if (venueId === "the-hub") {
        // The Hub International Airport Terminal (PURELY SOCIAL — NO STAGE, NO DANCEFLOOR!):
        // Polished terrazzo concourse, large central fountain & planted atrium plaza (blocked 4x4 basin at 18..21, 13..16),
        // wide open walkways around it, and warm timber café & lounge islands
        if (x >= 18 && x <= 21 && y >= 13 && y <= 16) {
          kind = "accent";
          blocked.add(tileKey(x, y));
        } else if (x >= 14 && x <= 25 && y >= 9 && y <= 20) kind = "deck";
        else if (x >= 4 && x <= 11 && y >= 7 && y <= 24) kind = "deck";
        else if (x >= 30 && x <= 41 && y >= 7 && y <= 24) kind = "deck";
        else if (y === 5 || y === 25 || x === 12 || x === 29) kind = "accent";
      } else if (venueId === "nyc-boroughs") {
        // NYC Rooftop: West-wall stage facing East, hardwood dancefloor east of stage, central lounge deck, east cocktail terrace
        if (x >= 8 && x <= 16 && y >= 6 && y <= 16) kind = "dancefloor";
        else if (x >= 23 && x <= 33 && y >= 9 && y <= 19) kind = "deck";
        else if (x >= 38 && x <= 43 && y >= 8 && y <= 24) kind = "deck";
        else if (y === 20 && x >= 7 && x <= 37) kind = "accent";
      } else if (venueId === "tokyo-shibuya-sky") {
        // Tokyo Sky Terrace: Far-north centered sky stage facing South, crosswalk dancefloor, east koi reflection pond, south observation deck
        if (x >= 35 && x <= 39 && y >= 7 && y <= 17) {
          kind = "water";
          blocked.add(tileKey(x, y));
        } else if (x >= 34 && x <= 40 && y >= 6 && y <= 18) kind = "deck";
        else if (x >= 18 && x <= 31 && y >= 6 && y <= 14) kind = ((x + y) % 3 === 0) ? "accent" : "dancefloor";
        else if (x >= 10 && x <= 15 && y >= 10 && y <= 18) kind = "deck";
        else if (x >= 14 && x <= 35 && y >= 22 && y <= 28) kind = "deck";
      } else if (venueId === "mexico-city-roma-plaza") {
        // CDMX Roma Rooftop: NE pergola stage facing South, oval talavera mosaic dancefloor, central planter plaza, west mezcal tile bar
        const cdmxOval = Math.pow((x - 34.5) / 6.2, 2) + Math.pow((y - 11.5) / 4.4, 2);
        const cdmxRing = Math.pow((x - 34.5) / 8.0, 2) + Math.pow((y - 11.5) / 6.0, 2);
        if (cdmxOval <= 1) kind = "dancefloor";
        else if (cdmxRing <= 1) kind = "accent";
        else if (x >= 6 && x <= 12 && y >= 8 && y <= 25) kind = "deck";
        else if (x >= 18 && x <= 25 && y >= 10 && y <= 18) kind = "deck";
        else if (y >= 26 && y <= 28 && x >= 10 && x <= 40) kind = "accent";
      } else if (venueId === "london-soho-arches") {
        // London Underground: North brick-arch stage facing South (Tube behind!), central sunken dance pit, east pub-booth gallery
        if (x >= 14 && x <= 25 && y >= 6 && y <= 13) kind = "dancefloor";
        else if (x >= 28 && x <= 42 && y >= 7 && y <= 24) kind = (y % 5 === 0) ? "accent" : "deck";
        else if (x === 12 && y >= 5 && y <= 34) kind = "accent";
      } else if (venueId === "berlin-underground") {
        // Berlin Underground: East-wall industrial stage facing West, stark concrete techno pit west of stage, west booths, north bar
        if (x >= 23 && x <= 32 && y >= 7 && y <= 18) kind = "dancefloor";
        else if (x >= 8 && x <= 21 && y >= 8 && y <= 24) kind = (x % 6 === 0) ? "accent" : "normal";
        else if (y === 22 && x >= 10 && x <= 42) kind = "accent";
        else if (y >= 2 && y <= 6 && x >= 10 && x <= 26) kind = "deck";
      } else if (venueId === "ibiza-superclub") {
        // Ibiza Beach Club: West boardwalk stage facing East toward poolside cabanas, open scenic ocean bay
        if (y <= 3 || x >= 43) {
          kind = "ocean";
          blocked.add(tileKey(x, y));
        } else if (x >= 19 && x <= 27 && y >= 9 && y <= 20) kind = "dancefloor";
        else if ((x >= 13 && x <= 31 && y >= 8 && y <= 21) || (x >= 32 && x <= 40 && y >= 8 && y <= 22)) kind = "deck";
        else if (x >= 46 || (y <= 1 && x >= 32)) kind = "accent";
        else kind = "sand";
      } else if (venueId === "miami-wynwood") {
        // Miami Beach Courtyard: South mural terrace stage facing North into the pastel art courtyard!
        if (y <= 3 || x >= 43) {
          kind = "ocean";
          blocked.add(tileKey(x, y));
        } else if (x >= 16 && x <= 27 && y >= 13 && y <= 20) kind = "dancefloor";
        else if (
          (x >= 29 && x <= 40 && y >= 7 && y <= 21) ||
          (x >= 14 && x <= 29 && y >= 8 && y <= 12)
        ) kind = "deck";
        else if (x >= 46 || (y <= 1 && x >= 30)) kind = "accent";
        else kind = "sand";
      } else if (venueId === "bangkok-nightlife") {
        // Bangkok Sky Market: Mid-west lantern terrace stage facing East across octagonal market dance court, east Songkran pool
        const dx = Math.abs(x - 16.5);
        const dy = Math.abs(y - 15.5);
        if (dx <= 5.5 && dy <= 5.5 && dx + dy <= 8.5) kind = "dancefloor";
        else if (x >= 37 && x <= 42 && y >= 10 && y <= 17) {
          kind = "water";
          blocked.add(tileKey(x, y));
        } else if (x >= 36 && x <= 43 && y >= 9 && y <= 18) kind = "deck";
        else if ((x === 24 || x === 35) && y >= 6 && y <= 38) kind = "accent";
      } else if (venueId === "sydney-harbour-deck") {
        // Sydney Harbour Deck: East harbour-view stage facing West toward stepped timber lounges & pond
        if (y <= 2 || x >= 41) {
          kind = "ocean";
          blocked.add(tileKey(x, y));
        } else if (x >= 38 && x <= 40) kind = "deck";
        else if (x >= 22 && x <= 31 && y >= 6 && y <= 17) kind = "dancefloor";
        else if (x >= 8 && x <= 14 && y >= 13 && y <= 19) {
          kind = "water";
          blocked.add(tileKey(x, y));
        } else if (x >= 7 && x <= 20 && y >= 8 && y <= 24) kind = "deck";
        else if (y >= 36 && x < 38) kind = "sand";
      } else if (venueId === "rio-carnival") {
        // Rio Carnival: South-East carnival promenade stage facing North across circular Copacabana mosaic plaza
        const dist = Math.hypot(x - 28.5, y - 14.5);
        if (dist <= 5.5) kind = "dancefloor";
        else if (y <= 3 || x >= 43) {
          kind = "ocean";
          blocked.add(tileKey(x, y));
        } else if (y <= 7 || x >= 39 || y >= 35) kind = "sand";
        else if (y === 32 && x < 43) kind = "deck";
        else if (x >= 8 && x <= 20 && y >= 9 && y <= 24) kind = "deck";
      } else if (venueId === "las-vegas-strip") {
        // Las Vegas Strip: Center-north sunken amphitheater stage facing South, twin dance pads framing illuminated fountain pool
        if (x >= 23 && x <= 26 && y >= 17 && y <= 21) {
          kind = "water";
          blocked.add(tileKey(x, y));
        } else if (
          (x >= 16 && x <= 21 && y >= 12 && y <= 18) ||
          (x >= 28 && x <= 33 && y >= 12 && y <= 18)
        ) {
          kind = "dancefloor";
        } else if (x >= 22 && x <= 27 && y >= 16 && y <= 22) kind = "deck";
        else if (y === 24 && x >= 11 && x <= 38) kind = "accent";
      } else if (venueId === "seoul-hongdae-night") {
        // Seoul Hongdae Night: Mid-west neon wall stage facing East across curved LED dancefloor & neon alley lounge
        const kCurve = Math.pow((x - 13.5) / 5.2, 2) + Math.pow((y - 18.5) / 5.8, 2);
        if (kCurve <= 1) kind = "dancefloor";
        else if (x >= 25 && x <= 40 && y >= 10 && y <= 24) kind = "deck";
        else if (x >= 32 && x <= 40 && y >= 4 && y <= 9) kind = "accent";
        else if (y === 11 && x >= 7 && x <= 24) kind = "accent";
      } else if (venueId === "iceland-aurora-lagoon") {
        // Reykjavik Aurora Lagoon: West basalt-ledge stage facing East over milky-ice-blue geothermal lagoon
        if (x >= 25 && x <= 34 && y >= 10 && y <= 16) {
          kind = "water";
          blocked.add(tileKey(x, y));
        } else if (x >= 11 && x <= 19 && y >= 8 && y <= 19) kind = "dancefloor";
        else if (x >= 24 && x <= 35 && y >= 9 && y <= 17) kind = "deck";
        else if ((x === 21 || x === 37) && y >= 6 && y <= 34) kind = "accent";
      }

      tiles.push({ x, y, kind });
    }
  }

  let stageSpot: { x: number; y: number; facing: Direction8 } | undefined;
  let stageEntrySpot: { x: number; y: number; facing: Direction8 } | undefined;
  let queueSpots: { x: number; y: number; facing: Direction8 }[] | undefined;
  let stageExitSpot: { x: number; y: number; facing: Direction8 } | undefined;
  let stageExitFloorSpot: { x: number; y: number; facing: Direction8 } | undefined;
  const backstageCorridorTiles: { x: number; y: number }[] = [];

  if (hasStage) {
    // Stage boundary: block stage deck except backstage corridor (u=-1..12, v=1)
    for (let u = 0; u <= 11; u++) {
      for (let v = 0; v <= 4; v++) {
        const pt = stageLocalToGrid(u, v);
        if (!(v === 1 && (u === 5 || u === 11))) {
          blocked.add(tileKey(pt.x, pt.y));
        }
      }
    }

    const spotPt = stageLocalToGrid(5, 1);
    stageSpot = { x: spotPt.x, y: spotPt.y, facing: sFacing };

    // Back-right entry stairs (u = 12, v = 1)
    const entryPt = stageLocalToGrid(12, 1);
    stageEntrySpot = { x: entryPt.x, y: entryPt.y, facing: rotLocalDir("W") };

    // Right-side stage queue line leading directly into back-right corner stairs (u = 13, v = 1..5)
    queueSpots = [1, 2, 3, 4, 5].map((v, idx) => {
      const qp = stageLocalToGrid(13, v);
      return {
        x: qp.x,
        y: qp.y,
        facing: idx === 0 ? rotLocalDir("W") : rotLocalDir("N")
      };
    });

    // Back-left exit stairs (u = -1, v = 1) & exit floor landing (u = -1, v = 2)
    const exitPt = stageLocalToGrid(-1, 1);
    const exitFloorPt = stageLocalToGrid(-1, 2);
    stageExitSpot = { x: exitPt.x, y: exitPt.y, facing: rotLocalDir("W") };
    stageExitFloorSpot = { x: exitFloorPt.x, y: exitFloorPt.y, facing: sFacing };

    for (let u = -1; u <= 12; u++) {
      const cp = stageLocalToGrid(u, 1);
      backstageCorridorTiles.push(cp);
      blocked.delete(tileKey(cp.x, cp.y));
    }
    for (const qs of queueSpots) blocked.delete(tileKey(qs.x, qs.y));
    blocked.delete(tileKey(stageExitFloorSpot.x, stageExitFloorSpot.y));
  }

  // Helper to add a prop safely (skipping water/ocean/stage/queue/exit/spawn tiles)
  const tileMap = new Map<string, TileKind>();
  for (const t of tiles) tileMap.set(tileKey(t.x, t.y), t.kind ?? "normal");
  const protectedStageZone = (x: number, y: number) =>
    (hasStage && x >= STAGE_X0 - 3 && x <= STAGE_X1 + 3 && y >= STAGE_Y0 - 3 && y <= STAGE_Y1 + 3) ||
    (Math.abs(x - spec.spawnX) <= 1 && Math.abs(y - spec.spawnY) <= 1) ||
    (x <= 2 && y >= 9 && y <= 13);

  const isClearFloor = (x: number, y: number) => {
    const k = tileMap.get(tileKey(x, y));
    return k !== undefined && k !== "water" && k !== "ocean" && k !== "stage";
  };

  const addProp = (p: VenueProp) => {
    if (!isClearFloor(p.x, p.y) || protectedStageZone(p.x, p.y)) return;
    props.push(p);
    blocked.add(tileKey(p.x, p.y));
  };

  const addSafeMultiSeat = (
    groupId: string,
    seatTiles: [number, number][],
    facing: Direction8,
    seat: "couch" | "booth" | "cabana" | "bench"
  ) => {
    for (const [sx, sy] of seatTiles) {
      if (!isClearFloor(sx, sy) || protectedStageZone(sx, sy) || blocked.has(tileKey(sx, sy))) return;
    }
    addMultiSeat(props, blocked, groupId, seatTiles, facing, seat);
  };

  if (hasStage) {
    // Both stage speakers pointing the EXACT SAME direction (facing: sFacing) at the exact same level (level: 0)
    const spkL = stageLocalToGrid(-1, 3);
    const spkR = stageLocalToGrid(12, 3);
    props.push({ id: "spk-l", kind: "speaker", x: spkL.x, y: spkL.y, facing: sFacing, level: 0 });
    props.push({ id: "spk-r", kind: "speaker", x: spkR.x, y: spkR.y, facing: sFacing, level: 0 });
    blocked.add(tileKey(spkL.x, spkL.y));
    blocked.add(tileKey(spkR.x, spkR.y));
  }

  // ── 2. Bespoke Per-Venue Seating, Bars & Potted Greenery (The Hub + 13 Global Cities!) ──
  if (venueId === "the-hub") {
    // ── Terminal Gate Bench Rows (multi-seat airport benches facing the glass windows & concourse) ──
    // North gate waiting zone (facing north glass curtain-wall windows & parked airliners!)
    addSafeMultiSeat("hub-bench-n1", [[6, 3], [7, 3], [8, 3], [9, 3]], "N", "bench");
    addSafeMultiSeat("hub-bench-n2", [[13, 3], [14, 3], [15, 3], [16, 3]], "N", "bench");
    addSafeMultiSeat("hub-bench-n3", [[22, 3], [23, 3], [24, 3], [25, 3]], "N", "bench");
    addSafeMultiSeat("hub-bench-n4", [[29, 3], [30, 3], [31, 3], [32, 3]], "N", "bench");
    // Second row of north concourse benches facing south toward atrium & departures
    addSafeMultiSeat("hub-bench-n5", [[13, 7], [14, 7], [15, 7]], "S", "bench");
    addSafeMultiSeat("hub-bench-n6", [[21, 7], [22, 7], [23, 7]], "S", "bench");
    addSafeMultiSeat("hub-bench-n7", [[29, 7], [30, 7], [31, 7]], "S", "bench");

    // West gate waiting zone (facing west glass curtain-wall windows & Gate B1 airliner!)
    addSafeMultiSeat("hub-bench-w1", [[2, 7], [2, 8], [2, 9]], "W", "bench");
    addSafeMultiSeat("hub-bench-w2", [[2, 15], [2, 16], [2, 17]], "W", "bench");
    addSafeMultiSeat("hub-bench-w3", [[2, 21], [2, 22], [2, 23]], "W", "bench");

    // South concourse atrium waiting benches (facing north into the open social plaza!)
    addSafeMultiSeat("hub-bench-s1", [[14, 23], [15, 23], [16, 23], [17, 23]], "N", "bench");
    addSafeMultiSeat("hub-bench-s2", [[21, 23], [22, 23], [23, 23], [24, 23]], "N", "bench");
    // Central Fountain & Atrium Plaza benches framing the centerpiece fountain (wide walkways around!)
    addSafeMultiSeat("hub-bench-c1", [[18, 9], [19, 9], [20, 9], [21, 9]], "S", "bench");
    addSafeMultiSeat("hub-bench-c2", [[18, 20], [19, 20], [20, 20], [21, 20]], "N", "bench");
    addSafeMultiSeat("hub-bench-c3", [[14, 13], [14, 14], [14, 15], [14, 16]], "E", "bench");
    addSafeMultiSeat("hub-bench-c4", [[25, 13], [25, 14], [25, 15], [25, 16]], "W", "bench");

    // ── Helper to build 1–4 person café & lounge tables surrounded by clickable chairs ──
    const addCafeTableGroup = (
      id: string,
      tx: number,
      ty: number,
      seats: ("N" | "S" | "E" | "W")[],
      seatStyle: "chrome" | "bistro" = "chrome"
    ) => {
      addProp({ id: id + "-tbl", kind: "table", x: tx, y: ty, table: "cafe" });
      for (const side of seats) {
        const dx = side === "E" ? 1 : side === "W" ? -1 : 0;
        const dy = side === "S" ? 1 : side === "N" ? -1 : 0;
        const face: Direction8 = side === "N" ? "S" : side === "S" ? "N" : side === "E" ? "W" : "E";
        addProp({
          id: id + "-ch-" + side,
          kind: "lounge",
          x: tx + dx,
          y: ty + dy,
          sittable: true,
          facing: face,
          seat: seatStyle,
          seatGroupId: id
        });
      }
    };

    // Central Fountain Atrium Café Tables (1–4 person hangout tables around the 4 corners of the fountain plaza!)
    addCafeTableGroup("hub-c-t1", 15, 10, ["N", "S", "E", "W"], "bistro"); // 4-person NW fountain plaza table
    addCafeTableGroup("hub-c-t2", 24, 10, ["N", "S", "E", "W"], "chrome"); // 4-person NE fountain plaza table
    addCafeTableGroup("hub-c-t3", 15, 19, ["N", "E", "W"], "chrome");      // 3-person SW fountain plaza table
    addCafeTableGroup("hub-c-t4", 24, 19, ["N", "S", "E", "W"], "bistro"); // 4-person SE fountain plaza table

    // West Concourse Café & Lounge Island (1, 2, 3, and 4-person tables!)
    addCafeTableGroup("hub-w-t1", 7, 9, ["N", "S", "E", "W"], "bistro");   // 4-person table
    addCafeTableGroup("hub-w-t2", 7, 14, ["N", "S", "E", "W"], "chrome");  // 4-person table
    addCafeTableGroup("hub-w-t3", 7, 19, ["N", "E", "W"], "bistro");       // 3-person table
    addCafeTableGroup("hub-w-t4", 10, 11, ["N", "S"], "chrome");           // 2-person table
    addCafeTableGroup("hub-w-t5", 10, 17, ["N", "S"], "bistro");           // 2-person table
    addCafeTableGroup("hub-w-t6", 7, 23, ["N"], "chrome");                 // 1-person solo table

    // East Terminal Food-Court & Espresso Lounge Island (1, 2, 3, and 4-person tables!)
    addCafeTableGroup("hub-e-t1", 32, 11, ["N", "S", "E", "W"], "chrome"); // 4-person table
    addCafeTableGroup("hub-e-t2", 32, 17, ["N", "S", "E", "W"], "bistro"); // 4-person table
    addCafeTableGroup("hub-e-t3", 37, 11, ["N", "E", "W"], "bistro");      // 3-person table
    addCafeTableGroup("hub-e-t4", 37, 17, ["E", "W"], "chrome");           // 2-person table
    addCafeTableGroup("hub-e-t5", 32, 22, ["N", "S", "W"], "chrome");      // 3-person table
    addCafeTableGroup("hub-e-t6", 37, 22, ["W"], "bistro");                // 1-person solo table

    // South Atrium Café Pods (2 & 4-person tables)
    addCafeTableGroup("hub-s-t1", 11, 26, ["N", "S", "E", "W"], "bistro"); // 4-person table
    addCafeTableGroup("hub-s-t2", 28, 26, ["N", "S", "E", "W"], "chrome"); // 4-person table
    addCafeTableGroup("hub-s-t3", 19, 27, ["E", "W"], "bistro");           // 2-person table

    // Terminal Espresso / Coffee Kiosk Bar counter on the east concourse
    addProp({ id: "bar-hub-espresso-1", kind: "bar", x: 39, y: 7 });
    addProp({ id: "bar-hub-espresso-2", kind: "bar", x: 40, y: 7 });

    // Potted chibi terminal palms & plants framing concourse walkways & seating zones
    for (const [px, py] of [[4, 6], [11, 6], [28, 6], [35, 6], [4, 24], [28, 22], [41, 14]] as [number, number][]) {
      addProp({ id: "hub-plant-" + px + "-" + py, kind: "plant", x: px, y: py });
    }
    for (const [px, py] of [[11, 21], [30, 6], [41, 22]] as [number, number][]) {
      addProp({ id: "hub-palm-" + px + "-" + py, kind: "palm", x: px, y: py });
    }
  } else if (venueId === "nyc-boroughs") {
    // NW terrace stage -> central lounge island + east cocktail bar + rooftop planters
    for (const [gx, gy, facing] of [
      [24, 11, "W"], [24, 16, "W"], [30, 11, "W"], [30, 16, "W"],
      [10, 19, "N"], [16, 19, "N"], [23, 24, "N"], [31, 24, "N"]
    ] as [number, number, Direction8][]) {
      addSafeMultiSeat("nyc-booth-" + gx + "-" + gy, [[gx, gy], [gx + 1, gy], [gx + 2, gy]], facing, (gx + gy) % 2 === 0 ? "couch" : "booth");
      addProp({ id: "nyc-tbl-" + gx + "-" + gy, kind: "table", x: gx + 1, y: gy - 1, table: "marble" });
    }
    addProp({ id: "bar-nyc-east-1", kind: "bar", x: 40, y: 11 });
    addProp({ id: "bar-nyc-east-2", kind: "bar", x: 40, y: 19 });
    for (const [px, py] of [[22, 6], [36, 6], [9, 17], [22, 21], [37, 25], [14, 25]] as [number, number][]) {
      addProp({ id: "nyc-plant-" + px + "-" + py, kind: "plant", x: px, y: py });
    }
    for (const [lx, ly] of [[22, 9], [36, 14], [12, 23], [35, 22]] as [number, number][]) {
      addProp({ id: "nyc-lamp-" + lx + "-" + ly, kind: "lamp", x: lx, y: ly });
    }
  } else if (venueId === "tokyo-shibuya-sky") {
    // Far-north centered sky stage -> twin glass-rail lounge wings + south observation deck
    for (const [gx, gy, facing] of [
      [11, 13, "E"], [11, 20, "E"], [18, 19, "N"], [25, 19, "N"],
      [17, 26, "N"], [25, 26, "N"], [34, 22, "W"], [41, 14, "W"]
    ] as [number, number, Direction8][]) {
      addSafeMultiSeat("tok-sofa-" + gx + "-" + gy, [[gx, gy], [gx + 1, gy], [gx + 2, gy]], facing, "couch");
      addProp({ id: "tok-tbl-" + gx + "-" + gy, kind: "table", x: gx + 1, y: gy - 1, table: "glass" });
    }
    addProp({ id: "bar-shibuya-w", kind: "bar", x: 7, y: 14 });
    addProp({ id: "bar-shibuya-e", kind: "bar", x: 42, y: 18 });
    for (const [px, py] of [[15, 6], [33, 6], [10, 17], [33, 19], [16, 23], [34, 25]] as [number, number][]) {
      addProp({ id: "tok-plant-" + px + "-" + py, kind: "plant", x: px, y: py });
    }
  } else if (venueId === "mexico-city-roma-plaza") {
    // NE pergola stage -> central planter courtyard + west tiled mezcal/cafe bar
    for (const [gx, gy, facing] of [
      [19, 12, "E"], [19, 17, "E"], [28, 20, "N"], [35, 20, "N"],
      [14, 23, "N"], [22, 24, "N"], [31, 26, "N"]
    ] as [number, number, Direction8][]) {
      addSafeMultiSeat("cdmx-sofa-" + gx + "-" + gy, [[gx, gy], [gx + 1, gy], [gx + 2, gy]], facing, "couch");
      addProp({ id: "cdmx-tbl-" + gx + "-" + gy, kind: "table", x: gx + 1, y: gy - 1, table: "teak" });
    }
    addProp({ id: "bar-cdmx-west-1", kind: "bar", x: 8, y: 11 });
    addProp({ id: "bar-cdmx-west-2", kind: "bar", x: 8, y: 19 });
    for (const [px, py] of [[15, 8], [24, 8], [15, 16], [25, 17], [13, 27], [39, 24]] as [number, number][]) {
      addProp({ id: "cdmx-plant-" + px + "-" + py, kind: "plant", x: px, y: py });
    }
  } else if (venueId === "london-soho-arches") {
    // West-wall brick-arch stage -> sunken dance pit + east pub-booth gallery + SE vinyl bar
    for (const [gx, gy, facing] of [
      [24, 10, "W"], [24, 16, "W"], [24, 22, "W"], [33, 10, "W"],
      [33, 16, "W"], [8, 21, "N"], [15, 21, "N"]
    ] as [number, number, Direction8][]) {
      addSafeMultiSeat("lon-booth-" + gx + "-" + gy, [[gx, gy], [gx + 1, gy], [gx + 2, gy]], facing, "booth");
      addProp({ id: "lon-tbl-" + gx + "-" + gy, kind: "table", x: gx + 1, y: gy - 1, table: "wood" });
    }
    addProp({ id: "bar-soho-east", kind: "bar", x: 39, y: 14 });
    addProp({ id: "bar-soho-se", kind: "bar", x: 36, y: 23 });
    for (const [px, py] of [[21, 8], [21, 19], [31, 7], [38, 9], [10, 25], [29, 25]] as [number, number][]) {
      addProp({ id: "lon-plant-" + px + "-" + py, kind: "plant", x: px, y: py });
    }
  } else if (venueId === "berlin-underground") {
    // East-side industrial platform stage -> west concrete booths + north bar
    for (const [gx, gy, facing] of [
      [10, 12, "E"], [10, 18, "E"], [18, 12, "E"], [18, 18, "E"],
      [28, 24, "N"], [35, 24, "N"], [14, 25, "N"]
    ] as [number, number, Direction8][]) {
      addSafeMultiSeat("ber-booth-" + gx + "-" + gy, [[gx, gy], [gx + 1, gy], [gx + 2, gy]], facing, "booth");
      addProp({ id: "ber-tbl-" + gx + "-" + gy, kind: "table", x: gx + 1, y: gy - 1, table: "glass" });
    }
    addProp({ id: "bar-berlin-n1", kind: "bar", x: 14, y: 5 });
    addProp({ id: "bar-berlin-n2", kind: "bar", x: 22, y: 5 });
    for (const [px, py] of [[9, 8], [25, 8], [9, 22], [26, 20], [41, 23]] as [number, number][]) {
      addProp({ id: "ber-plant-" + px + "-" + py, kind: "plant", x: px, y: py });
    }
  } else if (venueId === "ibiza-superclub") {
    // NW beachfront deck stage -> curving east & south cabanas + beach loungers
    for (const [cx, cy, facing] of [
      [33, 10, "W"], [34, 16, "W"], [31, 22, "N"], [23, 22, "N"], [15, 22, "N"]
    ] as [number, number, Direction8][]) {
      addSafeMultiSeat("ibz-cab-" + cx + "-" + cy, [[cx, cy], [cx + 1, cy]], facing, "cabana");
      addProp({ id: "ibz-tbl-" + cx + "-" + cy, kind: "table", x: cx, y: cy - 1, table: "teak" });
    }
    for (const [lx, ly] of [[14, 17], [18, 17], [24, 17], [28, 17]] as [number, number][]) {
      addProp({ id: "ibz-lng-" + lx + "-" + ly, kind: "lounge", x: lx, y: ly, sittable: true, facing: "N", seat: "lounger" });
    }
    addProp({ id: "bar-ibiza-east", kind: "bar", x: 40, y: 13 });
    for (const [px, py] of [[31, 6], [38, 8], [13, 15], [38, 22], [12, 24]] as [number, number][]) {
      addProp({ id: "ibz-palm-" + px + "-" + py, kind: "palm", x: px, y: py });
    }
    for (const [px, py] of [[32, 13], [21, 20], [29, 20]] as [number, number][]) {
      addProp({ id: "ibz-plant-" + px + "-" + py, kind: "plant", x: px, y: py });
    }
  } else if (venueId === "miami-wynwood") {
    // SW mural-courtyard stage -> NE & east pastel art-courtyard seating & palm planters
    for (const [gx, gy, facing] of [
      [27, 10, "W"], [34, 10, "W"], [27, 16, "W"], [34, 16, "W"],
      [27, 22, "W"], [13, 27, "N"], [20, 27, "N"]
    ] as [number, number, Direction8][]) {
      addSafeMultiSeat("mia-cab-" + gx + "-" + gy, [[gx, gy], [gx + 1, gy]], facing, "cabana");
      addProp({ id: "mia-tbl-" + gx + "-" + gy, kind: "table", x: gx + 1, y: gy - 1, table: "glass" });
    }
    addProp({ id: "bar-miami-ne", kind: "bar", x: 39, y: 12 });
    addProp({ id: "bar-miami-s", kind: "bar", x: 32, y: 26 });
    for (const [px, py] of [[25, 7], [38, 7], [25, 20], [40, 22], [10, 26], [24, 28]] as [number, number][]) {
      addProp({ id: "mia-palm-" + px + "-" + py, kind: "palm", x: px, y: py });
    }
    for (const [px, py] of [[14, 7], [22, 7], [31, 13], [17, 25]] as [number, number][]) {
      addProp({ id: "mia-plant-" + px + "-" + py, kind: "plant", x: px, y: py });
    }
  } else if (venueId === "bangkok-nightlife") {
    // Central-north lantern-canopy stage -> wraparound night-market seating & tropical planters
    for (const [gx, gy, facing] of [
      [10, 12, "E"], [10, 19, "E"], [18, 21, "N"], [25, 21, "N"],
      [14, 27, "N"], [24, 27, "N"], [33, 22, "W"]
    ] as [number, number, Direction8][]) {
      addSafeMultiSeat("bkk-sofa-" + gx + "-" + gy, [[gx, gy], [gx + 1, gy], [gx + 2, gy]], facing, "couch");
      addProp({ id: "bkk-tbl-" + gx + "-" + gy, kind: "table", x: gx + 1, y: gy - 1, table: "teak" });
    }
    addProp({ id: "bar-bkk-w1", kind: "bar", x: 7, y: 11 });
    addProp({ id: "bar-bkk-w2", kind: "bar", x: 7, y: 19 });
    for (const [px, py] of [[14, 7], [34, 7], [11, 24], [35, 25]] as [number, number][]) {
      addProp({ id: "bkk-palm-" + px + "-" + py, kind: "palm", x: px, y: py });
    }
    for (const [px, py] of [[15, 16], [33, 18], [22, 24], [31, 26]] as [number, number][]) {
      addProp({ id: "bkk-plant-" + px + "-" + py, kind: "plant", x: px, y: py });
    }
  } else if (venueId === "sydney-harbour-deck") {
    // East harbour-view stage -> stepped timber lounge terraces on west
    for (const [gx, gy, facing] of [
      [16, 10, "E"], [16, 16, "E"], [10, 22, "E"], [18, 22, "N"],
      [26, 20, "N"], [33, 20, "N"]
    ] as [number, number, Direction8][]) {
      addSafeMultiSeat("syd-cab-" + gx + "-" + gy, [[gx, gy], [gx + 1, gy]], facing, "cabana");
      addProp({ id: "syd-tbl-" + gx + "-" + gy, kind: "table", x: gx + 1, y: gy - 1, table: "teak" });
    }
    addProp({ id: "bar-syd-w", kind: "bar", x: 8, y: 9 });
    addProp({ id: "bar-syd-s", kind: "bar", x: 24, y: 26 });
    for (const [px, py] of [[21, 6], [15, 13], [21, 19], [36, 19], [14, 26]] as [number, number][]) {
      addProp({ id: "syd-plant-" + px + "-" + py, kind: "plant", x: px, y: py });
    }
  } else if (venueId === "rio-carnival") {
    // NE tropical promenade stage -> mosaic dance circle + palm-shaded seating west & south
    for (const [gx, gy, facing] of [
      [10, 11, "E"], [10, 17, "E"], [17, 11, "E"], [17, 17, "E"],
      [25, 22, "N"], [33, 22, "N"], [16, 24, "N"]
    ] as [number, number, Direction8][]) {
      addSafeMultiSeat("rio-cab-" + gx + "-" + gy, [[gx, gy], [gx + 1, gy]], facing, "cabana");
      addProp({ id: "rio-tbl-" + gx + "-" + gy, kind: "table", x: gx + 1, y: gy - 1, table: "teak" });
    }
    addProp({ id: "bar-rio-w1", kind: "bar", x: 7, y: 14 });
    addProp({ id: "bar-rio-s", kind: "bar", x: 22, y: 28 });
    for (const [px, py] of [[23, 6], [14, 8], [14, 21], [39, 21], [29, 27]] as [number, number][]) {
      addProp({ id: "rio-palm-" + px + "-" + py, kind: "palm", x: px, y: py });
    }
    for (const [px, py] of [[22, 14], [12, 24], [37, 25]] as [number, number][]) {
      addProp({ id: "rio-plant-" + px + "-" + py, kind: "plant", x: px, y: py });
    }
  } else if (venueId === "las-vegas-strip") {
    // Center-north sunken amphitheater stage -> VIP cabana horseshoe east & west, south neon bar
    for (const [cx, cy, facing] of [
      [10, 13, "E"], [10, 19, "E"], [14, 24, "N"], [31, 24, "N"],
      [36, 19, "W"], [36, 13, "W"]
    ] as [number, number, Direction8][]) {
      addSafeMultiSeat("veg-cab-" + cx + "-" + cy, [[cx, cy], [cx + 1, cy]], facing, "cabana");
      addProp({ id: "veg-tbl-" + cx + "-" + cy, kind: "table", x: cx + 1, y: cy - 1, table: "marble" });
    }
    addProp({ id: "bar-vegas-south", kind: "bar", x: 24, y: 27 });
    addProp({ id: "bar-vegas-west", kind: "bar", x: 7, y: 16 });
    for (const [px, py] of [[15, 9], [35, 9], [14, 21], [35, 21]] as [number, number][]) {
      addProp({ id: "veg-palm-" + px + "-" + py, kind: "palm", x: px, y: py });
    }
    for (const [px, py] of [[21, 24], [28, 24], [12, 10], [37, 10]] as [number, number][]) {
      addProp({ id: "veg-plant-" + px + "-" + py, kind: "plant", x: px, y: py });
    }
  } else if (venueId === "seoul-hongdae-night") {
    // West-flank indie-club stage -> neon alley lounge tables east, NE vinyl bar
    for (const [gx, gy, facing] of [
      [26, 12, "W"], [26, 18, "W"], [34, 12, "W"], [34, 18, "W"],
      [10, 24, "N"], [18, 24, "N"], [27, 25, "N"]
    ] as [number, number, Direction8][]) {
      addSafeMultiSeat("seo-booth-" + gx + "-" + gy, [[gx, gy], [gx + 1, gy], [gx + 2, gy]], facing, "booth");
      addProp({ id: "seo-tbl-" + gx + "-" + gy, kind: "table", x: gx + 1, y: gy - 1, table: "glass" });
    }
    addProp({ id: "bar-seoul-ne", kind: "bar", x: 36, y: 6 });
    addProp({ id: "bar-seoul-se", kind: "bar", x: 40, y: 21 });
    for (const [px, py] of [[23, 9], [23, 21], [31, 8], [39, 15], [14, 26]] as [number, number][]) {
      addProp({ id: "seo-plant-" + px + "-" + py, kind: "plant", x: px, y: py });
    }
  } else if (venueId === "iceland-aurora-lagoon") {
    // NW basalt-ledge stage -> geothermal aurora lagoon + heated lounge pods east & south
    for (const [gx, gy, facing] of [
      [12, 19, "N"], [19, 19, "N"], [26, 21, "N"], [33, 21, "N"],
      [37, 13, "W"], [15, 25, "N"], [25, 26, "N"]
    ] as [number, number, Direction8][]) {
      addSafeMultiSeat("ice-pod-" + gx + "-" + gy, [[gx, gy], [gx + 1, gy], [gx + 2, gy]], facing, "couch");
      addProp({ id: "ice-tbl-" + gx + "-" + gy, kind: "table", x: gx + 1, y: gy - 1, table: "wood" });
    }
    addProp({ id: "bar-ice-e", kind: "bar", x: 40, y: 18 });
    addProp({ id: "bar-ice-w", kind: "bar", x: 7, y: 16 });
    for (const [px, py] of [[24, 6], [36, 8], [10, 17], [23, 19], [36, 24]] as [number, number][]) {
      addProp({ id: "ice-plant-" + px + "-" + py, kind: "plant", x: px, y: py });
    }
  }

  if (hasStage) {
    addExtraStageSeating(venueId, props, blocked, tileMap, isClearFloor, stageBounds);
    addSocialDancefloorSeating(venueId, props, blocked, tileMap, isClearFloor, stageBounds);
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

  // 45-degree isometric furniture rule: venue furniture may only face the four
  // wall-aligned isometric directions (N / E / S / W world axes, which project as the
  // 45-degree diagonals of the isometric floor grid). Diagonal facings (NE / NW / SE / SW)
  // rotate a piece 45 degrees off the grid, so it renders straight-on with horizontal and
  // vertical screen edges. Snap every diagonal facing to the nearest grid-aligned facing.
  snapVenueFurnitureToIsometricFacings(props);

  // Keep the backstage corridor (left exit stairs <-> DJ booth <-> right entry stairs) + exit floor tile walkable
  // even if a venue prop landed there
  if (hasStage) {
    for (const cp of backstageCorridorTiles) blocked.delete(tileKey(cp.x, cp.y));
    if (queueSpots) for (const qs of queueSpots) blocked.delete(tileKey(qs.x, qs.y));
    if (stageExitFloorSpot) blocked.delete(tileKey(stageExitFloorSpot.x, stageExitFloorSpot.y));
  }

  const walkableTiles = new Set<string>();
  for (const t of tiles) {
    const k = tileKey(t.x, t.y);
    if (!blocked.has(k)) walkableTiles.add(k);
  }

  const spawn = { x: spec.spawnX, y: spec.spawnY };
  blocked.delete(tileKey(spawn.x, spawn.y));
  walkableTiles.add(tileKey(spawn.x, spawn.y));
  const npcs = buildVenueNpcs(venueId, stageSpot, queueSpots?.[0], spawn, props);

  return {
    tiles,
    walkableTiles,
    spawn,
    props,
    npcs,
    doorTile: { x: 0, y: 11 },
    outdoor: isOutdoor,
    stageFacing: hasStage ? sFacing : undefined,
    stageSpot,
    stageEntrySpot,
    queueSpots,
    stageExitSpot,
    stageExitFloorSpot,
    width: W,
    height: H
  };
}

function buildVenueNpcs(
  venueId: VenueId,
  stageSpot: { x: number; y: number; facing: Direction8 } | undefined,
  queue0: { x: number; y: number; facing: Direction8 } | undefined,
  spawn: { x: number; y: number },
  props: VenueProp[]
): WorldNpc[] {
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
    "the-hub": {
      names: ["Maya", "Liam", "Sora", "Mateo"],
      lines: [
        ["Welcome to The Hub! Grab a gate bench or a 4-seat café table while watching the jets outside.", "Best spot to meet up with friends before flying out to any city venue!"],
        ["Flight SF101 to Tokyo is boarding at Gate A1 — hanging out by the window before takeoff!", "Love watching the chunky chibi airliners taxi right past the glass."],
        ["Pull up a chair at our café table — plenty of room for friends and proximity chat!", "The espresso kiosk on the east concourse is always buzzing."],
        ["Every StudioFeed city connects right through The Hub!"]
      ],
      skin: ["#d89b6a", "#f1c7a6", "#fde2cf", "#8d5524"],
      hair: ["ponytail", "fade", "bob", "wavy"],
      hairCol: ["#291810", "#452414", "#18181b", "#3b2314"],
      tops: ["#0ea5e9", "#f59e0b", "#14b8a6", "#6366f1"],
      hats: ["none", "cap", "beanie", "none"]
    },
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
    topStyle: (["hoodie", "puffer", "zip-hoodie", "bomber", "rugby", "overshirt", "sweater", "tee"] as const)[(i + venueIdx) % 8],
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

  const seats = props.filter((p) => p.sittable);
  const firstSeat = seats[0];
  const secondSeat = seats[Math.min(seats.length - 1, 6)] ?? firstSeat;
  const seatX = firstSeat ? firstSeat.x : Math.max(4, spawn.x - 4);
  const seatY = firstSeat ? firstSeat.y : Math.min(44, spawn.y + 2);
  const seatFacing: Direction8 = firstSeat?.facing ?? "N";

  if (!stageSpot || !queue0) {
    // Purely social venue (e.g. The Hub): all 4 NPCs socialize at benches, café tables & concourse!
    const s2x = secondSeat ? secondSeat.x : Math.max(4, spawn.x - 2);
    const s2y = secondSeat ? secondSeat.y : Math.min(44, spawn.y - 2);
    return [
      {
        id: "npc-" + venueId + "-0",
        x: Math.max(4, spawn.x - 2),
        y: Math.max(4, spawn.y - 1),
        homeX: Math.max(4, spawn.x - 2),
        homeY: Math.max(4, spawn.y - 1),
        facing: "E",
        avatar: makeAvatar(0, "male"),
        replies: s.lines[0],
        initialRole: "floor"
      },
      {
        id: "npc-" + venueId + "-1",
        x: s2x,
        y: s2y,
        homeX: s2x,
        homeY: s2y,
        facing: secondSeat?.facing ?? "S",
        sitting: Boolean(secondSeat),
        avatar: makeAvatar(1, "female"),
        replies: s.lines[1],
        initialRole: "seated"
      },
      {
        id: "npc-" + venueId + "-2",
        x: seatX,
        y: seatY,
        homeX: seatX,
        homeY: seatY,
        facing: seatFacing,
        sitting: Boolean(firstSeat),
        avatar: makeAvatar(2, "female"),
        replies: s.lines[2],
        initialRole: "seated"
      },
      {
        id: "npc-" + venueId + "-3",
        x: Math.min(45, spawn.x + 2),
        y: Math.min(45, spawn.y + 1),
        homeX: Math.min(45, spawn.x + 2),
        homeY: Math.min(45, spawn.y + 1),
        facing: "N",
        avatar: makeAvatar(3, "male"),
        replies: s.lines[3],
        initialRole: "floor"
      }
    ];
  }

  return [
    // NPC 0: Starts performing on stage (home floor spot is near dancefloor when finished)
    {
      id: "npc-" + venueId + "-0",
      x: stageSpot.x,
      y: stageSpot.y,
      homeX: Math.max(3, spawn.x - 2),
      homeY: Math.max(3, spawn.y - 1),
      facing: stageSpot.facing,
      avatar: makeAvatar(0, "male"),
      replies: s.lines[0],
      initialRole: "stage"
    },
    // NPC 1: Starts in Stage Queue Spot #1 (home spot is near dancefloor when finished)
    {
      id: "npc-" + venueId + "-1",
      x: queue0.x,
      y: queue0.y,
      homeX: Math.min(46, spawn.x + 2),
      homeY: spawn.y,
      facing: queue0.facing,
      avatar: makeAvatar(1, "female"),
      replies: s.lines[1],
      initialRole: "queue"
    },
    // NPC 2: Seated on a venue sofa/booth facing the action
    {
      id: "npc-" + venueId + "-2",
      x: seatX,
      y: seatY,
      homeX: seatX,
      homeY: seatY,
      facing: seatFacing,
      sitting: Boolean(firstSeat),
      avatar: makeAvatar(2, "female"),
      replies: s.lines[2],
      initialRole: "seated"
    },
    // NPC 3: Hanging out near the dancefloor / lounge
    {
      id: "npc-" + venueId + "-3",
      x: Math.min(45, spawn.x + 3),
      y: Math.min(45, spawn.y + 1),
      homeX: Math.min(45, spawn.x + 3),
      homeY: Math.min(45, spawn.y + 1),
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
  isClearFloor: (x: number, y: number) => boolean,
  sb: { x0: number; x1: number; y0: number; y1: number; spawnX: number; spawnY: number }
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
    (x >= sb.x0 - 3 && x <= sb.x1 + 4 && y >= sb.y0 - 3 && y <= sb.y1 + 3) ||
    (x <= 2 && y >= 8 && y <= 14) ||
    (Math.abs(x - sb.spawnX) <= 2 && Math.abs(y - sb.spawnY) <= 2);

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
  isClearFloor: (x: number, y: number) => boolean,
  sb: { x0: number; x1: number; y0: number; y1: number; spawnX: number; spawnY: number }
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
    (x >= sb.x0 - 3 && x <= sb.x1 + 4 && y >= sb.y0 - 2 && y <= sb.y1 + 2) ||
    (x <= 2 && y >= 8 && y <= 14) ||
    (Math.abs(x - sb.spawnX) <= 2 && Math.abs(y - sb.spawnY) <= 2);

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

  // Sprinkle chunky retro-modern lounge props naturally across each of the 14 existing public venues
  // without blocking spawn, stage, doors, or existing seats.
  const loungePropPool: Record<VenueId, VenueProp["kind"][]> = {
    "the-hub": ["cooler", "vinyl-shelf", "lava-lamp", "arcade"],
    "bangkok-nightlife": ["cooler", "lava-lamp", "neon-art", "vinyl-shelf"],
    "berlin-underground": ["arcade", "neon-art", "vinyl-shelf", "cooler"],
    "ibiza-superclub": ["cooler", "lava-lamp", "neon-art", "cooler"],
    "rio-carnival": ["cooler", "lava-lamp", "neon-art", "vinyl-shelf"],
    "nyc-boroughs": ["vinyl-shelf", "arcade", "cooler", "lava-lamp"],
    "las-vegas-strip": ["arcade", "neon-art", "cooler", "lava-lamp"],
    "tokyo-shibuya-sky": ["arcade", "neon-art", "cooler", "vinyl-shelf"],
    "miami-wynwood": ["cooler", "neon-art", "lava-lamp", "arcade"],
    "mexico-city-roma-plaza": ["vinyl-shelf", "cooler", "lava-lamp", "neon-art"],
    "seoul-hongdae-night": ["arcade", "neon-art", "vinyl-shelf", "cooler"],
    "sydney-harbour-deck": ["cooler", "lava-lamp", "vinyl-shelf", "neon-art"],
    "london-soho-arches": ["vinyl-shelf", "arcade", "lava-lamp", "cooler"],
    "iceland-aurora-lagoon": ["lava-lamp", "cooler", "vinyl-shelf", "neon-art"]
  };
  const wantedKinds = loungePropPool[venueId as VenueId] ?? ["arcade", "cooler", "vinyl-shelf", "lava-lamp"];
  let placedLounge = 0;
  for (let pass = 0; pass < wantedKinds.length; pass++) {
    const k = wantedKinds[pass];
    let bestSpot: { x: number; y: number; score: number } | null = null;
    for (let y = 7; y <= 30; y += 2) {
      for (let x = 6; x <= 42; x += 2) {
        const tk = tileKey(x, y);
        if (!baseFree(x, y)) continue;
        // Keep a 1-tile ring clear around it so Auras can walk & view cleanly
        if (Math.hypot(x - dcx, y - dcy) < 4.5 || Math.hypot(x - dcx, y - dcy) > 17) continue;
        let tooClose = false;
        for (const p of props) {
          if (Math.hypot(p.x - x, p.y - y) < 2.4) { tooClose = true; break; }
        }
        if (tooClose) continue;
        const score = 20 - Math.abs(Math.hypot(x - dcx, y - dcy) - 9.5) + ((x * 7 + y * 13 + pass * 19) % 5) * 0.25;
        if (!bestSpot || score > bestSpot.score) bestSpot = { x, y, score };
      }
    }
    if (bestSpot) {
      props.push({
        id: `lounge-prop-${venueId}-${pass}-${k}`,
        kind: k,
        x: bestSpot.x,
        y: bestSpot.y,
        facing: dirToward(bestSpot.x, bestSpot.y, dcx, dcy)
      });
      blocked.add(tileKey(bestSpot.x, bestSpot.y));
      occupied.add(tileKey(bestSpot.x, bestSpot.y));
      placedLounge++;
    }
  }
  void placedLounge;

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
  } else if (shape === "penthouse") {
    // 12 x 12 Luxury Panoramic Penthouse Suite
    for (let x = 0; x < 12; x++) {
      for (let y = 0; y < 12; y++) {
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
