import { AvatarConfig, Direction8, PlacedFurniture, RoomShapeId, VenueId } from "@studiofeed/shared";
import { tileKey } from "../engine/Pathfinding";

export interface VenueProp {
  id: string;
  kind: "stage" | "speaker" | "lounge" | "palm" | "bar" | "pool-edge" | "desk-pc";
  x: number;
  y: number;
  label?: string;
}

export interface WorldNpc {
  id: string;
  x: number;
  y: number;
  facing: Direction8;
  avatar: AvatarConfig;
  replies: string[];
  lastBubble?: { text: string; expiresAt: number };
}

export interface SceneLayout {
  tiles: { x: number; y: number; kind?: "normal" | "stage" | "water" | "accent" }[];
  walkableTiles: Set<string>;
  spawn: { x: number; y: number };
  props: VenueProp[];
  npcs: WorldNpc[];
  deskPcTile?: { x: number; y: number };
  stageCenter?: { x: number; y: number };
}

function makeRectTiles(w: number, h: number): { x: number; y: number; kind?: "normal" | "stage" | "water" | "accent" }[] {
  const out: { x: number; y: number; kind?: "normal" | "stage" | "water" | "accent" }[] = [];
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      out.push({ x, y, kind: "normal" });
    }
  }
  return out;
}

export function buildVenueLayout(venueId: VenueId): SceneLayout {
  const width = 14;
  const height = 14;
  const tiles = makeRectTiles(width, height);

  // Mark stage area at top corner (x: 4..9, y: 0..2)
  for (const t of tiles) {
    if (t.x >= 4 && t.x <= 9 && t.y <= 2) {
      t.kind = "stage";
    } else if ((venueId === "miami-beach" || venueId === "monaco-beach") && t.y >= 12) {
      t.kind = "water";
    } else if (venueId === "la-rooftop" && t.x >= 11 && t.y >= 4 && t.y <= 10) {
      t.kind = "water";
    } else if (t.x >= 5 && t.x <= 8 && t.y >= 4 && t.y <= 7) {
      t.kind = "accent";
    }
  }

  const props: VenueProp[] = [
    { id: "dj-stage", kind: "stage", x: 6.5, y: 1.2, label: "Live DJ Stage" },
    { id: "spk-l", kind: "speaker", x: 3, y: 1 },
    { id: "spk-r", kind: "speaker", x: 10, y: 1 },
    { id: "lounge-1", kind: "lounge", x: 2, y: 6 },
    { id: "lounge-2", kind: "lounge", x: 2, y: 9 },
    { id: "lounge-3", kind: "lounge", x: 10, y: 8 },
    { id: "bar-1", kind: "bar", x: 11, y: 2 }
  ];

  if (venueId === "miami-beach" || venueId === "la-rooftop" || venueId === "monaco-beach") {
    props.push(
      { id: "palm-1", kind: "palm", x: 1, y: 2 },
      { id: "palm-2", kind: "palm", x: 12, y: 2 },
      { id: "palm-3", kind: "palm", x: 1, y: 11 }
    );
  }

  const blocked = new Set<string>();
  for (const t of tiles) {
    if (t.kind === "water") blocked.add(tileKey(t.x, t.y));
  }
  for (const p of props) {
    if (p.kind === "stage") {
      for (let sx = 5; sx <= 8; sx++) {
        blocked.add(tileKey(sx, 1));
      }
    } else {
      blocked.add(tileKey(Math.round(p.x), Math.round(p.y)));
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
    spawn: { x: 6, y: 8 },
    props,
    npcs,
    stageCenter: { x: 6.5, y: 1.5 }
  };
}

function buildVenueNpcs(venueId: VenueId): WorldNpc[] {
  const vibeLines: Record<VenueId, string[][]> = {
    "ny-rooftop": [
      ["Manhattan skyline hits different when the 808s drop!", "Play your beat on the stage — I'll upvote it!"],
      ["Welcome to NY Rooftop! Step closer so we can talk.", "Love the bass on this deck tonight."],
      ["Trying out a new hip-hop loop on my Studio PC later.", "You got any 30-second heat ready?"]
    ],
    "la-rooftop": [
      ["Golden hour by the infinity pool is undefeated.", "Drop an electronic track on the booth!"],
      ["West Hollywood vibes! Need more Likes for that Modern Sectional.", "This crowd upvotes fast if the tempo slaps."]
    ],
    "miami-beach": [
      ["Ocean breeze + boardwalk bass = perfection.", "Walk right up if you wanna chat — 2-unit proximity!"],
      ["South Beach energy! That neon stage is glowing tonight.", "Let's hear a summer beat!"]
    ],
    "monaco-beach": [
      ["Monte Carlo terrace looking sharp tonight.", "Saving my Likes for an extra V-Shape private room!"],
      ["Welcome to Monaco Beach! Classic Riviera soundstage.", "Play a clean track and earn those Likes."]
    ],
    "germany-underground": [
      ["Berlin basement acoustics are insane. Crank the sub!", "Careful — this crowd downvotes hard if the groove drags."],
      ["4-on-the-floor techno all night!", "Queue your Electronic pack track on the stage!"]
    ],
    "seattle-underground": [
      ["Brick walls, warm amps, pure Seattle indie energy.", "Try the Rock or Country pack on your Studio PC!"],
      ["Love this underground cellar. Cozy hangout spot.", "Step within 2 tiles so I can hear you over the amps!"]
    ]
  };

  const lines = vibeLines[venueId];
  const baseNpcs: WorldNpc[] = [
    {
      id: `${venueId}-npc-1`,
      x: 5,
      y: 5,
      facing: "SE",
      avatar: {
        displayName: "Maya",
        gender: "female",
        clothingId: "f-cropped-neon",
        hairStyle: "ponytail",
        hairColor: "#f43f5e",
        bodySize: "athletic",
        faceStyle: "friendly",
        skinTone: "#d89b6a"
      },
      replies: lines[0]
    },
    {
      id: `${venueId}-npc-2`,
      x: 8,
      y: 6,
      facing: "SW",
      avatar: {
        displayName: "Devon",
        gender: "male",
        clothingId: "m-bomber-gold",
        hairStyle: "fade",
        hairColor: "#18181b",
        bodySize: "broad",
        faceStyle: "cool",
        skinTone: "#864e2c"
      },
      replies: lines[1]
    },
    {
      id: `${venueId}-npc-3`,
      x: 4,
      y: 9,
      facing: "NE",
      avatar: {
        displayName: "Sora",
        gender: "female",
        clothingId: "f-cyber-glam",
        hairStyle: "bob",
        hairColor: "#06b6d4",
        bodySize: "slim",
        faceStyle: "expressive",
        skinTone: "#f3c6a5"
      },
      replies: lines[2] ?? lines[0]
    }
  ];

  return baseNpcs;
}

export function buildPrivateRoomLayout(
  shape: RoomShapeId,
  placedFurniture: PlacedFurniture[],
  floorDecalIds: Set<string>
): SceneLayout {
  const tiles: { x: number; y: number; kind?: "normal" | "stage" | "water" | "accent" }[] = [];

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
    // Large V-Shape: two connected rectangles forming a V-shape in isometric view
    // Wing A: x 0..14, y 0..6 (15x7) + Wing B: x 0..6, y 7..14 (7x8) -> joined at corner vertex (0..6, 0..6)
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

  // Every private room includes a small Desk + Studio PC
  const deskPcTile = { x: 2, y: 1 };
  const props: VenueProp[] = [
    { id: "studio-desk-pc", kind: "desk-pc", x: deskPcTile.x, y: deskPcTile.y, label: "Studio PC" }
  ];

  const blocked = new Set<string>([tileKey(deskPcTile.x, deskPcTile.y)]);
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
    deskPcTile
  };
}
